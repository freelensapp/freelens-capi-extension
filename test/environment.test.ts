// The checks of the scripts of the test environment that need no cluster: the pins, the API server of a
// kubeconfig of the scripts and its node, the local Docker, the digest of a download, the files of an archive,
// the private state and its lock, the environment of a command, the containers that `down` deletes and what it
// decides, the providers of the real project against the pins, the command line, what the scripts make of the
// files of a release and of a chart, the fixtures: the shift of their times, the cleaning of a captured
// object, their apply, their YAML, their states and the sets of the repository, and the captures of Kamaji of
// SPEC-0028: the cluster of the captures, its pins and its providers, the commands, the nine states, the cleaning and
// the README of their sets and the definitions of Kamaji on the first tier.

import { once } from "node:events";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { Worker } from "node:worker_threads";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { filesOfTarball, headerChecksum } from "../e2e/scripts/archives.mts";
import {
  assertDigest,
  assertKindNode,
  assertLocalDocker,
  isLoopbackHost,
  localApiServer,
  sha256,
  workloadContainerIds,
} from "../e2e/scripts/checks.mts";
import {
  applyExtensionConfigs,
  applyObjects,
  assertRealProject,
  CAPTURE_LEAVES_OUT,
  COMMAND_NAMES,
  CommandFailure,
  captureNamespaces,
  checkExtensionConfigs,
  completed,
  DOWN_WORKLOADS,
  IDENTITY_NAMESPACE,
  initArguments,
  KAMAJI_WORKLOADS,
  kamajiProvidersAgainstPins,
  namespaceReader,
  onceItSucceeds,
  openUpgradeWorkload,
  ownNamespaceProblem,
  parseCommand,
  providerDeployments,
  providersAgainstPins,
  realProjectInits,
  removeCapture,
  removeExtensionConfigs,
  removeObjects,
  runtimeSdkProblem,
  TargetRefusal,
  TIER_RESOURCES,
  TIERS,
  takeDown,
  workOnFixtures,
} from "../e2e/scripts/commands.mts";
import {
  everyPinnedFile,
  helmArchive,
  kamajiChartFile,
  kamajiEtcdChart,
  kamajiExtensionPackage,
  kamajiProviderAsset,
  metallbManifest,
  pinnedContent,
  RETRY_WAITS,
  sveltosChart,
  sveltosExtensionPackage,
} from "../e2e/scripts/downloads.mts";
import {
  applyPlan,
  CAPTURE_TIME,
  cleanObject,
  creationLevels,
  DRAIN_TIME_WORDS,
  EXTENSION_CONFIG_RESOURCE,
  EXTENSION_CONFIGS_FILE,
  EXTENSION_CONFIGS_STATE,
  extensionConfigDifferences,
  FIXTURE_CHECKSUM,
  FIXTURE_FINALIZER,
  FIXTURE_RESOURCES,
  FIXTURES_FOLDER,
  fixtureFiles,
  fixtureResourcesOn,
  HOST_BOOT_ID,
  HOST_CAPACITY,
  HOST_KERNEL,
  holdsHostCapacity,
  IPAM_POOL_RESOURCES,
  isTime,
  KAMAJI_RESOURCES,
  MARK,
  OPERATOR_RESOURCES,
  PROBE_TIME_WORDS,
  REMEDIATION_TIME_WORDS,
  readExtensionConfigs,
  readFixtureSet,
  roundTripDifferences,
  secondsBetween,
  setFailuresMessage,
  shiftTime,
  shiftTimes,
  timesInsideText,
} from "../e2e/scripts/fixtures.mts";
import {
  assertCapturesHost,
  childEnvironment,
  clusterctlAsset,
  conntrackMax,
  conntrackSetting,
  INOTIFY_LIMITS,
  inotifySettings,
  raiseConntrackMax,
  restoreConntrackMax,
} from "../e2e/scripts/host.mts";
import {
  ADDRESS_HELPER,
  assertChartDependencies,
  describedClusterRow,
  digestLines,
  KAMAJI_CLUSTER,
  KAMAJI_STATES,
  kamajiReadme,
  kamajiReadmeVersions,
  nextMinor,
  readmeRecords,
} from "../e2e/scripts/kamaji.mts";
import {
  AUTOSCALER_MAX_SIZE,
  AUTOSCALER_MIN_SIZE,
  chartDefinitions,
  clusterctlConfiguration,
  clusterWithoutTopology,
  clusterWithRolloutStates,
  customResourceDefinitions,
  definitionName,
  definitionsToApply,
  IPAM_POOL_GROUP,
  ipamPoolDefinitions,
  KAMAJI_PROVIDER,
  KINDNET_LABEL,
  kamajiCluster,
  kindnetLabelArgument,
  kindnetManifest,
  kindnetResources,
  metallbPool,
  objectsWithoutStatus,
  poolAddress,
  realProjectProviders,
  relabeledDefinitions,
  repositoryFiles,
  rolloutStatesDeployments,
  S7,
  s7Clusters,
  s7ClusterWithNoReference,
} from "../e2e/scripts/manifests.mts";
import {
  compareReleases,
  kubernetesMinor,
  PINS_FILE,
  parsePins,
  parseWorkflowPins,
  readPins,
} from "../e2e/scripts/pins.mts";
import { isKamajiState, PENDING_SETS, SET_STATES, statesOf } from "../e2e/scripts/sets.mts";
import {
  changedFiles,
  fingerprints,
  isInside,
  kubeconfigFiles,
  preparePrivateFolder,
  stateFolder,
  takeLock,
} from "../e2e/scripts/state.mts";
import {
  DISABLE_MACHINE_CREATE,
  FIXTURE_STATES,
  fixtureReadme,
  fixtureRelease,
  HAND_WRITTEN_STATES,
  healthChecksPending,
  MINUTES_TO_HEALTHY,
  notHealthy,
  pausedConditionsRecord,
  pausedRevisionRecord,
  REVISION,
  ROLLOUT_AFTER_EXPIRED,
  readmeVersions,
  rolloutAfterRefusal,
  rolloutStatesMissed,
  rolloutStatesPending,
  selects,
} from "../e2e/scripts/states.mts";
import { UPGRADE_STEPS } from "../e2e/scripts/upgrade.mts";
import { parseDocuments, plainAllowed, stringifyDocuments } from "../e2e/scripts/yaml.mts";

import type {
  CapturesTier,
  DefinitionsSession,
  DownOperations,
  FixturesWork,
  InventoryProvider,
  ProviderDeployment,
  Tier,
  Workload,
} from "../e2e/scripts/commands.mts";
import type { Fetch, PinnedFile } from "../e2e/scripts/downloads.mts";
import type { KubeObject, SetFailure } from "../e2e/scripts/fixtures.mts";
import type { ConntrackHost } from "../e2e/scripts/host.mts";
import type { KamajiProject, KamajiState } from "../e2e/scripts/kamaji.mts";
import type { FixtureState, RealProject } from "../e2e/scripts/states.mts";

const root = join(import.meta.dirname, "..");
const pinsText = readFileSync(join(root, PINS_FILE), "utf8");

// The folders that a test made, removed after it.
const folders: string[] = [];

function folder(): string {
  const made = mkdtempSync(join(tmpdir(), "capi-environment-test-"));

  folders.push(made);
  return made;
}

afterEach(() => {
  for (const made of folders.splice(0)) rmSync(made, { recursive: true, force: true });
});

// The pins file of the repository, changed by `change`.
function changedPins(change: (pins: Record<string, any>) => void): string {
  const pins = JSON.parse(pinsText);

  change(pins);
  return JSON.stringify(pins);
}

describe("the pins", () => {
  it("reads the pins of the repository, and kind from the integration workflow", () => {
    expect(() => readPins(root)).not.toThrow();
  });

  it("pins the Kubernetes of the kind clusters inside the range that it declares, which Renovate keeps", () => {
    const { version, supported } = readPins(root).pins.managementKubernetes;
    const from = kubernetesMinor(supported.from);
    const to = kubernetesMinor(supported.to);
    const rule = JSON.parse(readFileSync(join(root, ".renovaterc.json"), "utf8")).packageRules.find(
      (packageRule: { matchDepNames?: string[] }) => packageRule.matchDepNames?.includes("kindest/node"),
    );
    const allowed = new RegExp(rule.allowedVersions.slice(1, -1));

    expect(kubernetesMinor(version)).toBeGreaterThanOrEqual(from);
    expect(kubernetesMinor(version)).toBeLessThanOrEqual(to);
    // The rule of Renovate allows the same minor versions as the pins, and no other.
    for (let minor = from - 2; minor <= to + 2; minor++) {
      expect(allowed.test(`v1.${minor}.0`)).toBe(minor >= from && minor <= to);
    }
  });

  it.each([
    [
      "a digest in capitals",
      (pins: Record<string, any>) => {
        pins.clusterApi.assets["core-components.yaml"] = pins.clusterApi.assets["core-components.yaml"].toUpperCase();
      },
      /clusterApi\.assets\.core-components\.yaml is not a SHA-256 digest/,
    ],
    [
      "a digest cut short",
      (pins: Record<string, any>) => {
        pins.clusterApiOperator.assets["operator-components.yaml"] = pins.clusterApiOperator.assets[
          "operator-components.yaml"
        ].slice(0, 16);
      },
      /clusterApiOperator\.assets\.operator-components\.yaml is not a SHA-256 digest/,
    ],
    [
      "a source without its digest",
      (pins: Record<string, any>) => {
        delete pins.clusterApi.sources["test/e2e/data/cni/kindnet/kindnet.yaml"];
      },
      /clusterApi\.sources misses test\/e2e\/data\/cni\/kindnet\/kindnet\.yaml/,
    ],
    [
      "an asset the scripts do not download",
      (pins: Record<string, any>) => {
        pins.clusterApi.assets["clusterctl-windows-amd64.exe"] = "0".repeat(64);
      },
      /clusterApi\.assets has clusterctl-windows-amd64\.exe, which the scripts do not know/,
    ],
    [
      "a prerelease",
      (pins: Record<string, any>) => {
        pins.clusterApi.version = `${pins.clusterApi.version}-beta.1`;
      },
      /clusterApi\.version is not a release version/,
    ],
    [
      "a version without its v",
      (pins: Record<string, any>) => {
        pins.certManager.version = pins.certManager.version.slice(1);
      },
      /certManager\.version is not a release version/,
    ],
    [
      "a Kubernetes of the workload clusters that is not a release",
      (pins: Record<string, any>) => {
        pins.clusterApi.workloadKubernetesVersion = "latest";
      },
      /clusterApi\.workloadKubernetesVersion is not a release version/,
    ],
    [
      "a Kubernetes to upgrade the workload clusters from that is not a release",
      (pins: Record<string, any>) => {
        pins.clusterApi.workloadKubernetesUpgradeFrom = "v1.36";
      },
      /clusterApi\.workloadKubernetesUpgradeFrom is not a release version/,
    ],
    [
      "a Kubernetes to upgrade the workload clusters from that is not before theirs",
      (pins: Record<string, any>) => {
        pins.clusterApi.workloadKubernetesUpgradeFrom = pins.clusterApi.workloadKubernetesVersion;
      },
      /clusterApi\.workloadKubernetesUpgradeFrom v1\.\d+\.\d+ is not before clusterApi\.workloadKubernetesVersion/,
    ],
    [
      "a commit cut short",
      (pins: Record<string, any>) => {
        pins.clusterApi.commit = pins.clusterApi.commit.slice(0, 12);
      },
      /clusterApi\.commit is not a commit/,
    ],
    [
      "another repository for Renovate",
      (pins: Record<string, any>) => {
        pins.clusterApiOperator.depName = "kubernetes-sigs/cluster-api";
      },
      /clusterApiOperator\.depName is not kubernetes-sigs\/cluster-api-operator/,
    ],
    [
      "another datasource for Renovate",
      (pins: Record<string, any>) => {
        pins.clusterApi.datasource = "github-tags";
      },
      /clusterApi\.datasource is not github-releases/,
    ],
    [
      "a version before its datasource and depName, which Renovate does not read",
      (pins: Record<string, any>) => {
        const { version, ...rest } = pins.clusterApiOperator;

        pins.clusterApiOperator = { version, ...rest };
      },
      /clusterApiOperator: datasource, depName and version do not follow each other in this order/,
    ],
    [
      "a pin of a project the scripts do not know",
      (pins: Record<string, any>) => {
        pins.calico = { version: "v3.30.0", assets: {} };
      },
      /has calico, which the scripts do not know/,
    ],
    [
      "a Kubernetes of the kind clusters above the range that it declares",
      (pins: Record<string, any>) => {
        const { supported } = pins.managementKubernetes;

        pins.managementKubernetes.version = `v1.${kubernetesMinor(supported.to) + 1}.0`;
      },
      /managementKubernetes\.version v1\.\d+\.0 is outside v1\.\d+ to v1\.\d+/,
    ],
    [
      "a Kubernetes of the kind clusters below the range that it declares",
      (pins: Record<string, any>) => {
        const { supported } = pins.managementKubernetes;

        pins.managementKubernetes.version = `v1.${kubernetesMinor(supported.from) - 1}.0`;
      },
      /managementKubernetes\.version v1\.\d+\.0 is outside/,
    ],
    [
      "a range of the Kubernetes of the kind clusters that is not of minor versions",
      (pins: Record<string, any>) => {
        pins.managementKubernetes.supported.to = `${pins.managementKubernetes.supported.to}.0`;
      },
      /managementKubernetes\.supported\.to is not a minor version/,
    ],
    [
      "another image for the Kubernetes of the kind clusters",
      (pins: Record<string, any>) => {
        pins.managementKubernetes.depName = "kindest/haproxy";
      },
      /managementKubernetes\.depName is not kindest\/node/,
    ],
    [
      "a version of the Sveltos extension with a v, which npm does not write",
      (pins: Record<string, any>) => {
        pins.sveltos.extension.version = `v${pins.sveltos.extension.version}`;
      },
      /sveltos\.extension\.version is not a version/,
    ],
    [
      "a digest of the chart of Sveltos cut short",
      (pins: Record<string, any>) => {
        pins.sveltos.chart.sha256 = pins.sveltos.chart.sha256.slice(0, 32);
      },
      /sveltos\.chart\.sha256 is not a SHA-256 digest/,
    ],
    [
      "the pins of S6 without the chart of Sveltos",
      (pins: Record<string, any>) => {
        delete pins.sveltos.chart;
      },
      /sveltos misses chart/,
    ],
    [
      "an address for the package of the Sveltos extension, which the scripts make",
      (pins: Record<string, any>) => {
        pins.sveltos.extension.url = "https://example.com/sveltos-extension.tgz";
      },
      /sveltos\.extension has url, which the scripts do not know/,
    ],
    // The pin of the Kamaji extension of SPEC-0028 (P18), refused without its digest, as the others.
    [
      "the pins without the Kamaji extension",
      (pins: Record<string, any>) => {
        delete pins.kamajiExtension;
      },
      /misses kamajiExtension/,
    ],
    [
      "the Kamaji extension without its digest",
      (pins: Record<string, any>) => {
        delete pins.kamajiExtension.sha256;
      },
      /kamajiExtension misses sha256/,
    ],
    [
      "a digest of the Kamaji extension cut short",
      (pins: Record<string, any>) => {
        pins.kamajiExtension.sha256 = pins.kamajiExtension.sha256.slice(0, 32);
      },
      /kamajiExtension\.sha256 is not a SHA-256 digest/,
    ],
    [
      "a version of the Kamaji extension with a v, which npm does not write",
      (pins: Record<string, any>) => {
        pins.kamajiExtension.version = `v${pins.kamajiExtension.version}`;
      },
      /kamajiExtension\.version is not a version/,
    ],
    [
      "an address for the package of the Kamaji extension, which the scripts make",
      (pins: Record<string, any>) => {
        pins.kamajiExtension.url = "https://example.com/kamaji-extension.tgz";
      },
      /kamajiExtension has url, which the scripts do not know/,
    ],
    // The pins of the cluster of the captures of SPEC-0028 (P3), each refused without its digest, as the others.
    [
      "the Kamaji control plane provider without the digest of its metadata",
      (pins: Record<string, any>) => {
        delete pins.kamajiProvider.assets["metadata.yaml"];
      },
      /kamajiProvider\.assets misses metadata\.yaml/,
    ],
    [
      "a digest of the components of the Kamaji control plane provider in capitals",
      (pins: Record<string, any>) => {
        const assets = pins.kamajiProvider.assets;

        assets["control-plane-components.yaml"] = assets["control-plane-components.yaml"].toUpperCase();
      },
      /kamajiProvider\.assets\.control-plane-components\.yaml is not a SHA-256 digest/,
    ],
    [
      "a file of the chart of Kamaji without its digest",
      (pins: Record<string, any>) => {
        pins.kamaji.chart["charts/kamaji/templates/controller.yaml"] = "";
      },
      /kamaji\.chart\.charts\/kamaji\/templates\/controller\.yaml is not a SHA-256 digest/,
    ],
    // Each of the files of the chart that the scripts read themselves, as helm and the first tier take them.
    ...[
      "Chart.yaml",
      "Chart.lock",
      "values.yaml",
      "crds/kamaji.clastix.io_tenantcontrolplanes.yaml",
      "crds/kamaji.clastix.io_datastores.yaml",
    ].map((file): [string, (pins: Record<string, any>) => void, string] => [
      `the chart of Kamaji without ${file}, a file that the scripts read themselves`,
      (pins) => {
        delete pins.kamaji.chart[`charts/kamaji/${file}`];
      },
      `kamaji.chart misses charts/kamaji/${file}`,
    ]),
    [
      "a file outside the folder of the chart of Kamaji",
      (pins: Record<string, any>) => {
        pins.kamaji.chart["charts/kamaji/../../go.mod"] = "0".repeat(64);
      },
      /kamaji\.chart has charts\/kamaji\/\.\.\/\.\.\/go\.mod, which is not a file of the folder charts\/kamaji/,
    ],
    [
      "a version of Kamaji that is not an edge release, the one kind of release that it publishes",
      (pins: Record<string, any>) => {
        pins.kamaji.version = pins.kamaji.version.replace(/-edge$/, "");
      },
      /kamaji\.version is not an edge release/,
    ],
    [
      "a commit of Kamaji cut short",
      (pins: Record<string, any>) => {
        pins.kamaji.commit = pins.kamaji.commit.slice(0, 12);
      },
      /kamaji\.commit is not a commit/,
    ],
    [
      "kamaji-etcd without its digest",
      (pins: Record<string, any>) => {
        delete pins.kamajiEtcd.sha256;
      },
      /kamajiEtcd misses sha256/,
    ],
    [
      "a digest of MetalLB cut short",
      (pins: Record<string, any>) => {
        pins.metallb.sha256 = pins.metallb.sha256.slice(0, 63);
      },
      /metallb\.sha256 is not a SHA-256 digest/,
    ],
    [
      "a version of MetalLB without its v",
      (pins: Record<string, any>) => {
        pins.metallb.version = pins.metallb.version.slice(1);
      },
      /metallb\.version is not a release version/,
    ],
    [
      "helm without its digest",
      (pins: Record<string, any>) => {
        delete pins.helm.sha256;
      },
      /helm misses sha256/,
    ],
    [
      "the pins without MetalLB",
      (pins: Record<string, any>) => {
        delete pins.metallb;
      },
      /misses metallb/,
    ],
    // The IPAM provider and the runtime extension of the real project (SPEC-0015, P16), refused as the others.
    [
      "the pins without the IPAM provider",
      (pins: Record<string, any>) => {
        delete pins.ipamProvider;
      },
      /misses ipamProvider/,
    ],
    [
      "an IPAM provider with the depName of another project",
      (pins: Record<string, any>) => {
        pins.ipamProvider.depName = "kubernetes-sigs/cluster-api";
      },
      /ipamProvider\.depName is not kubernetes-sigs\/cluster-api-ipam-provider-in-cluster/,
    ],
    [
      "an asset of the IPAM provider that the scripts do not download",
      (pins: Record<string, any>) => {
        pins.ipamProvider.assets["cluster-template.yaml"] = pins.ipamProvider.assets["metadata.yaml"];
      },
      /ipamProvider\.assets has cluster-template\.yaml, which the scripts do not know/,
    ],
    [
      "the assets of Cluster API without the test extension",
      (pins: Record<string, any>) => {
        delete pins.clusterApi.assets["runtime-extension-components-development.yaml"];
      },
      /clusterApi\.assets misses runtime-extension-components-development\.yaml/,
    ],
  ])("refuses %s", (_case, change, error) => {
    expect(() => parsePins(changedPins(change))).toThrow(error);
  });

  it("gives every release on GitHub that Renovate follows the rule that asks its digests in the same pull request", () => {
    const { packageRules } = JSON.parse(readFileSync(join(root, ".renovaterc.json"), "utf8")) as {
      packageRules: { matchFileNames?: string[]; matchDepNames?: string[]; prBodyNotes?: string[] }[];
    };
    const rules = packageRules.filter((rule) => rule.matchFileNames?.includes(PINS_FILE) && rule.prBodyNotes);
    const followed = (Object.values(JSON.parse(pinsText)) as { datasource?: string; depName?: string }[])
      .filter((pin) => pin.datasource === "github-releases")
      .map((pin) => pin.depName);

    expect(followed).toContain("kubernetes-sigs/cluster-api-ipam-provider-in-cluster");
    expect(rules.map((rule) => [...(rule.matchDepNames ?? [])].sort())).toEqual([[...followed].sort()]);
  });

  it("refuses a file that is not JSON", () => {
    expect(() => parsePins(pinsText.replace("{", "["))).toThrow(/is not JSON/);
  });

  // A workflow with the env of the template, and versions of no release in particular.
  const workflow = [
    "name: Integration tests",
    "",
    "env:",
    "  kind_version: 0.1.2 # datasource=github-releases depName=kubernetes-sigs/kind",
    "  kubernetes_version: 1.2.3 # datasource=docker depName=kindest/node",
    "",
    "jobs:",
    "  test-integration:",
    "    env:",
    "      DO_NOT_TRACK: 1",
    "",
  ].join("\n");

  it("reads kind from the top-level env of the workflow, without the hint of Renovate", () => {
    expect(parseWorkflowPins(workflow)).toEqual({ kind: "0.1.2" });
  });

  it.each([
    [
      "without kind",
      (text: string) => text.replace(/^ {2}kind_version:.*$/m, ""),
      /kind_version of .* is not a version/,
    ],
    [
      "with a version that is not one",
      (text: string) => text.replace(/^( {2}kind_version:) \S+/m, "$1 latest"),
      /kind_version of .* is not a version/,
    ],
    [
      "with kind only in the env of a job",
      (text: string) =>
        text.replace(/^ {2}kind_version:.*$/m, "").replace(/^( {4}env:)$/m, "$1\n      kind_version: 0.1.2"),
      /kind_version of .* is not a version/,
    ],
    [
      "with kind twice",
      (text: string) => text.replace(/^( {2}kind_version:.*)$/m, "$1\n$1"),
      /sets kind_version twice/,
    ],
  ])("refuses a workflow %s", (_case, change, error) => {
    const changed = change(workflow);

    expect(changed).not.toBe(workflow);
    expect(() => parseWorkflowPins(changed)).toThrow(error);
  });
});

// A kubeconfig of the scripts, as `kubectl config view --raw -o json` prints the one that kind writes.
function kindKubeconfig(server = "https://127.0.0.1:41234"): Record<string, any> {
  const name = "kind-freelens-capi-definitions";

  return {
    kind: "Config",
    apiVersion: "v1",
    preferences: {},
    clusters: [{ name, cluster: { server, "certificate-authority-data": "Q0E=" } }],
    users: [{ name, user: { "client-certificate-data": "Q0VSVA==", "client-key-data": "S0VZ" } }],
    contexts: [{ name, context: { cluster: name, user: name } }],
    "current-context": name,
  };
}

const NODE_ID = "a1".repeat(32);

// The node of the kind cluster, as `docker inspect` prints it.
function kindNode(port = "41234", hostIp = "127.0.0.1"): Record<string, any>[] {
  return [
    {
      Id: NODE_ID,
      Name: "/freelens-capi-definitions-control-plane",
      State: { Running: true },
      Config: {
        Labels: { "io.x-k8s.kind.cluster": "freelens-capi-definitions", "io.x-k8s.kind.role": "control-plane" },
      },
      Mounts: [{ Source: "/var/run/docker.sock", Destination: "/var/run/docker.sock" }],
      NetworkSettings: { Ports: { "6443/tcp": [{ HostIp: hostIp, HostPort: port }] } },
    },
  ];
}

describe("the check of a local API server", () => {
  const context = "kind-freelens-capi-definitions";

  it.each([
    "https://127.0.0.1:41234",
    "https://127.0.0.2:41234",
    "https://127.1:41234",
    "https://[::1]:41234",
    "https://[0:0:0:0:0:0:0:1]:41234",
  ])("accepts %s", (server) => {
    expect(isLoopbackHost(localApiServer(kindKubeconfig(server), context).hostname)).toBe(true);
  });

  it.each([
    "https://10.0.0.1:6443",
    "https://192.168.1.20:6443",
    "https://[::ffff:127.0.0.1]:6443",
    "https://localhost:6443",
    "https://kubernetes.example.com:6443",
    "https://127.0.0.1.example.com:6443",
  ])("refuses %s", (server) => {
    expect(() => localApiServer(kindKubeconfig(server), context)).toThrow(/is not a loopback address/);
  });

  it.each([
    [
      "a server over HTTP",
      (config: Record<string, any>) => {
        config.clusters[0].cluster.server = "http://127.0.0.1:41234";
      },
      /not reached over HTTPS/,
    ],
    [
      "a server with no port",
      (config: Record<string, any>) => {
        config.clusters[0].cluster.server = "https://127.0.0.1";
      },
      /has no port/,
    ],
    [
      "a second context",
      (config: Record<string, any>) => {
        config.contexts.push({ name: "production", context: { cluster: "production", user: "production" } });
      },
      /does not hold one context/,
    ],
    [
      "another current context",
      (config: Record<string, any>) => {
        config["current-context"] = "production";
      },
      /names another context/,
    ],
    [
      "a context that names another cluster",
      (config: Record<string, any>) => {
        config.contexts[0].context.cluster = "production";
      },
      /does not name the cluster and the user of its kubeconfig/,
    ],
    [
      "a context that names another user",
      (config: Record<string, any>) => {
        config.contexts[0].context.user = "production";
      },
      /does not name the cluster and the user of its kubeconfig/,
    ],
    [
      "a cluster with no authority",
      (config: Record<string, any>) => {
        delete config.clusters[0].cluster["certificate-authority-data"];
      },
      /not reached with the authority of kind alone/,
    ],
    [
      "a proxy",
      (config: Record<string, any>) => {
        config.clusters[0].cluster["proxy-url"] = "http://127.0.0.1:3128";
      },
      /not reached with the authority of kind alone/,
    ],
    [
      "a cluster that skips the verification of the server",
      (config: Record<string, any>) => {
        config.clusters[0].cluster["insecure-skip-tls-verify"] = true;
      },
      /not reached with the authority of kind alone/,
    ],
    [
      "a credential plugin",
      (config: Record<string, any>) => {
        config.users[0].user = { exec: { command: "aws", args: ["eks", "get-token"] } };
      },
      /is not the client certificate of kind/,
    ],
  ])("refuses %s", (_case, change, error) => {
    const config = kindKubeconfig();

    change(config);
    expect(() => localApiServer(config, context)).toThrow(error);
  });

  const server = localApiServer(kindKubeconfig(), context);
  const expected = { name: "freelens-capi-definitions", server, nodeId: NODE_ID, dockerSocket: true };

  it("accepts the node that the scripts created, which publishes the API server", () => {
    expect(() => assertKindNode(kindNode(), expected)).not.toThrow();
  });

  it.each([
    ["a node that the state did not record", (node: Record<string, any>) => node, { nodeId: undefined }, /no record/],
    [
      "another container of the same name",
      (node: Record<string, any>) => {
        node.Id = "b2".repeat(32);
      },
      {},
      /is not the container that the scripts created/,
    ],
    [
      "another name",
      (node: Record<string, any>) => {
        node.Name = "/freelens-capi-definitions-worker";
      },
      {},
      /is not the control plane node of the kind cluster freelens-capi-definitions/,
    ],
    [
      "the label of another kind cluster",
      (node: Record<string, any>) => {
        node.Config.Labels["io.x-k8s.kind.cluster"] = "freelens-capi-management";
      },
      {},
      /is not the control plane node/,
    ],
    [
      "another role",
      (node: Record<string, any>) => {
        node.Config.Labels["io.x-k8s.kind.role"] = "worker";
      },
      {},
      /is not the control plane node/,
    ],
    [
      "a node that is not running",
      (node: Record<string, any>) => {
        node.State.Running = false;
        node.NetworkSettings.Ports = {};
      },
      {},
      /is not running: start it with docker start freelens-capi-definitions-control-plane/,
    ],
    [
      "another port",
      (node: Record<string, any>) => {
        node.NetworkSettings.Ports["6443/tcp"][0].HostPort = "41235";
      },
      {},
      /does not publish its API server at 127\.0\.0\.1:41234/,
    ],
    [
      "every address",
      (node: Record<string, any>) => {
        node.NetworkSettings.Ports["6443/tcp"][0].HostIp = "0.0.0.0";
      },
      {},
      /does not publish its API server/,
    ],
    [
      "no socket of Docker for the real project",
      (node: Record<string, any>) => {
        node.Mounts = [];
      },
      {},
      /does not mount the socket of Docker/,
    ],
  ])("refuses %s", (_case, change, override, error) => {
    const nodes = kindNode();

    change(nodes[0]);
    expect(() => assertKindNode(nodes, { ...expected, ...override })).toThrow(error);
  });
});

describe("the local Docker", () => {
  it("accepts a Unix socket, from the context or from DOCKER_HOST", () => {
    expect(() => assertLocalDocker(undefined, "unix:///var/run/docker.sock")).not.toThrow();
    expect(() => assertLocalDocker("unix:///run/user/1000/docker.sock", "unix:///var/run/docker.sock")).not.toThrow();
  });

  it.each([
    ["a context over TCP", undefined, "tcp://192.168.1.20:2376"],
    ["a context over SSH", undefined, "ssh://builder@192.168.1.20"],
    ["DOCKER_HOST over TCP, before a local context", "tcp://127.0.0.1:2375", "unix:///var/run/docker.sock"],
    ["DOCKER_HOST over SSH, before a local context", "ssh://builder@192.168.1.20", "unix:///var/run/docker.sock"],
  ])("refuses %s", (_case, dockerHost, endpoint) => {
    expect(() => assertLocalDocker(dockerHost, endpoint)).toThrow(/the scripts need the local Docker/);
  });
});

describe("the check of a digest", () => {
  // The SHA-256 of "abc", from FIPS 180-2.
  const abc = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

  it("accepts the content that has the pinned digest", () => {
    expect(() => assertDigest("abc", Buffer.from("abc"), abc)).not.toThrow();
  });

  it("refuses any other content", () => {
    expect(() => assertDigest("abc", Buffer.from("abd"), abc)).toThrow(
      /abc has the SHA-256 [0-9a-f]{64}, and the pin is ba7816bf/,
    );
    expect(() => assertDigest("abc", Buffer.from(""), abc)).toThrow(/and the pin is/);
  });

  it("refuses a pin that is not a digest", () => {
    expect(() => assertDigest("abc", Buffer.from("abc"), abc.toUpperCase())).toThrow(/is not a SHA-256 digest/);
    expect(() => assertDigest("abc", Buffer.from("abc"), abc.slice(0, 63))).toThrow(/is not a SHA-256 digest/);
  });
});

describe("the downloads", () => {
  const content = Buffer.from("the content of a release asset\n");

  function pinned(cache: string): PinnedFile {
    return {
      name: "asset.yaml",
      url: "https://github.com/example/example/releases/download/v1.0.0/asset.yaml",
      file: join(cache, "asset.yaml"),
      digest: sha256(content),
      executable: false,
    };
  }

  // A fetch that answers with `answer`, and counts its calls.
  function fetching(answer: Buffer | Error): { fetch: Fetch; calls: () => number } {
    let calls = 0;
    const fetch: Fetch = async () => {
      calls++;
      if (answer instanceof Error) throw answer;
      return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array(answer).buffer };
    };

    return { fetch, calls: () => calls };
  }

  const quiet = { log: () => undefined, pause: async () => undefined };

  it("keeps a download that has its digest", async () => {
    const file = pinned(folder());
    const { fetch, calls } = fetching(content);

    expect(await pinnedContent(file, { ...quiet, fetch })).toEqual(content);
    expect(readFileSync(file.file)).toEqual(content);
    expect(calls()).toBe(1);
  });

  it("refuses a download that does not have its digest, and keeps nothing", async () => {
    const file = pinned(folder());
    const { fetch } = fetching(Buffer.from("another content\n"));

    await expect(pinnedContent(file, { ...quiet, fetch })).rejects.toThrow(/asset\.yaml has the SHA-256/);
    expect(existsSync(file.file)).toBe(false);
    expect(existsSync(`${file.file}.part`)).toBe(false);
  });

  it("uses a copy of the cache that has its digest, with no download", async () => {
    const file = pinned(folder());
    const { fetch, calls } = fetching(new Error("no network"));

    writeFileSync(file.file, content);
    expect(await pinnedContent(file, { ...quiet, fetch })).toEqual(content);
    expect(calls()).toBe(0);
  });

  it("removes a copy of the cache that changed, and downloads the file again", async () => {
    const file = pinned(folder());
    const { fetch, calls } = fetching(content);

    writeFileSync(file.file, "a copy cut sh");
    expect(await pinnedContent(file, { ...quiet, fetch })).toEqual(content);
    expect(calls()).toBe(1);
  });

  it("removes a copy of the cache that changed also when the download fails", async () => {
    const file = pinned(folder());
    const { fetch } = fetching(new Error("no network"));

    writeFileSync(file.file, "a copy cut sh");
    await expect(pinnedContent(file, { ...quiet, fetch })).rejects.toThrow(/no network/);
    expect(existsSync(file.file)).toBe(false);
  });

  it("downloads a file again when asked, and keeps the copy when the download fails", async () => {
    const file = pinned(folder());
    const { fetch, calls } = fetching(new Error("no network"));

    writeFileSync(file.file, content);
    await expect(pinnedContent(file, { ...quiet, fetch, fresh: true })).rejects.toThrow(/no network/);
    expect(calls()).toBe(RETRY_WAITS.length + 1);
    expect(readFileSync(file.file)).toEqual(content);
  });

  // A fetch that answers with each status in turn, and with the content once none is left; the waits and the lines of
  // the log are kept.
  function answering(...statuses: number[]) {
    const waits: number[] = [];
    const lines: string[] = [];
    let calls = 0;

    return {
      waits,
      lines,
      calls: () => calls,
      options: {
        fetch: async () => {
          const status = statuses[calls++] ?? 200;

          return { ok: status === 200, status, arrayBuffer: async () => new Uint8Array(content).buffer };
        },
        log: (line: string) => lines.push(line),
        pause: async (milliseconds: number) => waits.push(milliseconds),
      },
    };
  }

  it("waits longer before each new attempt while the host fails or asks to wait, and says so", async () => {
    const file = pinned(folder());
    const host = answering(503, 429, 408, 500);

    expect(await pinnedContent(file, host.options)).toEqual(content);
    expect(host.waits).toEqual([5_000, 15_000, 45_000, 90_000]);
    expect(host.lines).toEqual([
      "Downloading asset.yaml",
      ...[
        [503, 5],
        [429, 15],
        [408, 45],
        [500, 90],
      ].map(
        ([status, seconds]) =>
          `Downloading asset.yaml failed: ${file.url} answered ${status}. Another attempt in ${seconds} seconds`,
      ),
    ]);
  });

  it("gives up after the last wait, with the answer of the host", async () => {
    const file = pinned(folder());
    const host = answering(...Array<number>(RETRY_WAITS.length + 1).fill(503));

    await expect(pinnedContent(file, host.options)).rejects.toThrow(
      `Downloading asset.yaml failed: ${file.url} answered 503`,
    );
    expect(host.waits).toEqual(RETRY_WAITS);
    expect(existsSync(file.file)).toBe(false);
  });

  it("does not ask again for a file that the host refuses for good", async () => {
    for (const status of [403, 404, 410]) {
      const file = pinned(folder());
      const host = answering(status);

      await expect(pinnedContent(file, host.options)).rejects.toThrow(
        `Downloading asset.yaml failed: ${file.url} answered ${status}`,
      );
      expect(host.calls()).toBe(1);
      expect(host.waits).toEqual([]);
    }
  });

  it("lists every pinned file once, from the official source of its project", () => {
    const { pins } = readPins(root);
    const files = everyPinnedFile(pins, "/cache");

    expect(new Set(files.map((file) => file.url)).size).toBe(files.length);
    expect(files.map((file) => file.digest).sort()).toEqual(
      [
        ...Object.values(pins.clusterApi.assets),
        ...Object.values(pins.clusterApi.sources),
        ...Object.values(pins.clusterApiOperator.assets),
        ...Object.values(pins.certManager.assets),
        ...Object.values(pins.ipamProvider.assets),
        pins.sveltos.extension.sha256,
        pins.sveltos.chart.sha256,
        pins.kamajiExtension.sha256,
        ...Object.values(pins.kamajiProvider.assets),
        ...Object.values(pins.kamaji.chart),
        pins.kamajiEtcd.sha256,
        pins.metallb.sha256,
        pins.helm.sha256,
      ].sort(),
    );
    for (const file of files) {
      expect(file.url).toMatch(
        /^https:\/\/(github\.com\/(kubernetes-sigs\/cluster-api|kubernetes-sigs\/cluster-api-operator|kubernetes-sigs\/cluster-api-ipam-provider-in-cluster|cert-manager\/cert-manager|projectsveltos\/helm-charts|clastix\/cluster-api-control-plane-provider-kamaji)\/releases\/download\/|raw\.githubusercontent\.com\/(kubernetes-sigs\/cluster-api|clastix\/kamaji)\/[0-9a-f]{40}\/|raw\.githubusercontent\.com\/metallb\/metallb\/v\d+\.\d+\.\d+\/|registry\.npmjs\.org\/@freelensapp\/(sveltos|kamaji)-extension\/-\/|clastix\.github\.io\/charts\/kamaji-etcd-|get\.helm\.sh\/helm-v\d+\.\d+\.\d+-linux-amd64\.tar\.gz$)/,
      );
    }
  });

  it("takes the IPAM provider from its own release and the test extension from that of Cluster API, at the versions of the pins (SPEC-0015, P16)", () => {
    const { pins } = readPins(root);
    const { version: ipam } = pins.ipamProvider;
    const { version: clusterApi } = pins.clusterApi;
    const files = everyPinnedFile(pins, "/cache");
    const folder = "https://github.com/kubernetes-sigs/cluster-api-ipam-provider-in-cluster/releases/download";

    for (const name of ["ipam-components.yaml", "metadata.yaml"] as const) {
      expect(files).toContainEqual({
        name: `${name} of the IPAM provider in-cluster ${ipam}`,
        url: `${folder}/${ipam}/${name}`,
        file: `/cache/cluster-api-ipam-provider-in-cluster/${ipam}/${name}`,
        digest: pins.ipamProvider.assets[name],
        executable: false,
      });
    }

    const extension = "runtime-extension-components-development.yaml";

    expect(files.find((file) => file.digest === pins.clusterApi.assets[extension])?.url).toBe(
      `https://github.com/kubernetes-sigs/cluster-api/releases/download/${clusterApi}/${extension}`,
    );
  });

  it("takes the package of the Sveltos extension from the npm registry, and the chart of Sveltos from its release, at the versions of the pins (SPEC-0004, P29)", () => {
    const { pins } = readPins(root);
    const { version: extension } = pins.sveltos.extension;
    const { version: chart } = pins.sveltos.chart;

    expect(sveltosExtensionPackage(pins, "/cache")).toEqual({
      name: `the package of @freelensapp/sveltos-extension ${extension}`,
      url: `https://registry.npmjs.org/@freelensapp/sveltos-extension/-/sveltos-extension-${extension}.tgz`,
      file: join("/cache", "sveltos-extension", extension, `sveltos-extension-${extension}.tgz`),
      digest: pins.sveltos.extension.sha256,
      executable: false,
    });
    expect(sveltosChart(pins, "/cache")).toEqual({
      name: `the chart projectsveltos ${chart}`,
      url: `https://github.com/projectsveltos/helm-charts/releases/download/projectsveltos-${chart}/projectsveltos-${chart}.tgz`,
      file: join("/cache", "projectsveltos", chart, `projectsveltos-${chart}.tgz`),
      digest: pins.sveltos.chart.sha256,
      executable: false,
    });
    // The releases that SPEC-0001 read and that the CI of the Sveltos extension applies at that release.
    expect([extension, chart]).toEqual(["2.1.0", "1.16.1"]);
  });

  it("takes the package of the Kamaji extension from the npm registry, at the version and the digest of its pin (SPEC-0028, P18)", () => {
    const { pins } = readPins(root);
    const { version, sha256 } = pins.kamajiExtension;

    expect(kamajiExtensionPackage(pins, "/cache")).toEqual({
      name: `the package of @freelensapp/kamaji-extension ${version}`,
      url: `https://registry.npmjs.org/@freelensapp/kamaji-extension/-/kamaji-extension-${version}.tgz`,
      file: join("/cache", "kamaji-extension", version, `kamaji-extension-${version}.tgz`),
      digest: sha256,
      executable: false,
    });
    // The release that SPEC-0028 read, as it numbers it, and the SHA-256 of the file of its package, which the probe
    // of the host computed (SPEC-0028, K19, H2).
    expect([version, sha256]).toEqual(["2.0.1", "ace9d244f04af7ddc4fee7b7a914d9f406942e4d6b2e151a44d1f6049aa94fe4"]);
    expect(everyPinnedFile(pins, "/cache").filter((file) => file.url.includes("kamaji-extension"))).toHaveLength(1);
  });

  it("refuses the package of the Kamaji extension when its content is not the one of its pin (SPEC-0028, P18)", async () => {
    const { pins } = readPins(root);
    const folder = mkdtempSync(join(tmpdir(), "freelens-capi-kamaji-extension-"));

    try {
      const file = kamajiExtensionPackage(pins, folder);
      const fetch = async () => ({
        ok: true,
        status: 200,
        arrayBuffer: async () => new TextEncoder().encode("another package").buffer as ArrayBuffer,
      });

      await expect(pinnedContent(file, { fetch, log: () => undefined })).rejects.toThrow(
        /kamaji-extension 2\.0\.1 has the SHA-256/,
      );
      expect(existsSync(file.file)).toBe(false);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});

// An entry of a tar archive, as the POSIX ustar format writes it: a header of 512 bytes, with its checksum, then its data
// in blocks of 512 bytes.
function tarEntry(name: string, data: string, options: { type?: string; prefix?: string } = {}): Buffer {
  const content = Buffer.from(data);
  const header = Buffer.alloc(512);

  header.write(name, 0, 100, "utf8");
  header.write("0000644\0", 100);
  header.write("0000000\0", 108);
  header.write("0000000\0", 116);
  header.write(`${content.length.toString(8).padStart(11, "0")}\0`, 124);
  header.write("00000000000\0", 136);
  header.write(options.type ?? "0", 156);
  header.write("ustar\0", 257);
  header.write("00", 263);
  header.write(options.prefix ?? "", 345, 155, "utf8");
  header.write(`${headerChecksum(header).toString(8).padStart(6, "0")}\0 `, 148);
  return Buffer.concat([header, content, Buffer.alloc((512 - (content.length % 512)) % 512)]);
}

// A record of an extended header of pax: its length, which counts the whole record, then the key and the value.
function paxRecord(key: string, value: string): string {
  const body = ` ${key}=${value}\n`;
  let length = body.length + 1;

  while (`${length}${body}`.length !== length) length++;
  return `${length}${body}`;
}

// A gzipped tar archive of the entries, with the two empty blocks that end it.
function tarball(...entries: Buffer[]): Buffer {
  return gzipSync(Buffer.concat([...entries, Buffer.alloc(1024)]));
}

describe("the files of an archive", () => {
  it("keeps the regular files by their path, with their content, and no folder or link", () => {
    const files = filesOfTarball(
      tarball(
        tarEntry("chart/", "", { type: "5" }),
        tarEntry("chart/Chart.yaml", "name: chart\n"),
        tarEntry("chart/crds/a.yaml", "x".repeat(700)),
        tarEntry("chart/link", "", { type: "2" }),
      ),
    );

    expect([...files.keys()]).toEqual(["chart/Chart.yaml", "chart/crds/a.yaml"]);
    expect(files.get("chart/Chart.yaml")?.toString("utf8")).toBe("name: chart\n");
    expect(files.get("chart/crds/a.yaml")?.toString("utf8")).toBe("x".repeat(700));
  });

  it("takes the path of an entry from its prefix, from the extended header of pax before it, and from a long name of GNU", () => {
    const long = `chart/crds/${"a".repeat(120)}.yaml`;
    const files = filesOfTarball(
      tarball(
        tarEntry("b.yaml", "b", { prefix: "chart/crds" }),
        tarEntry("PaxHeader", paxRecord("path", long), { type: "x" }),
        tarEntry("cut-short.yaml", "pax"),
        tarEntry("././@LongLink", `${long}-gnu\0`, { type: "L" }),
        tarEntry("cut-short.yaml", "gnu"),
        tarEntry("old.yaml", "old", { type: "\0" }),
      ),
    );

    expect(Object.fromEntries([...files].map(([path, data]) => [path, data.toString("utf8")]))).toEqual({
      "chart/crds/b.yaml": "b",
      [long]: "pax",
      [`${long}-gnu`]: "gnu",
      "old.yaml": "old",
    });
  });

  it("refuses a header that does not match its checksum, and an archive cut short", () => {
    const entry = tarEntry("chart/Chart.yaml", "name: chart\n");
    const changed = Buffer.from(entry);

    changed[0] = "C".charCodeAt(0);
    expect(() => filesOfTarball(tarball(changed))).toThrow(/does not match the checksum of its header/);
    expect(() => filesOfTarball(gzipSync(entry))).toThrow(/cut short: it does not end with an empty block/);
    expect(() => filesOfTarball(gzipSync(tarEntry("chart/crds/a.yaml", "x".repeat(700)).subarray(0, 600)))).toThrow(
      /cut short: an entry has less data than its header says/,
    );
  });
});

describe("the private state", () => {
  it("is in $XDG_STATE_HOME when it is an absolute path, and in ~/.local/state otherwise", () => {
    expect(stateFolder({ XDG_STATE_HOME: "/state" }, "/home/user")).toBe("/state/freelens-capi-extension");
    expect(stateFolder({ XDG_STATE_HOME: "state" }, "/home/user")).toBe(
      "/home/user/.local/state/freelens-capi-extension",
    );
    expect(stateFolder({}, "/home/user")).toBe("/home/user/.local/state/freelens-capi-extension");
  });

  it("tells a path inside a folder from one beside it", () => {
    expect(isInside("/repository", "/repository")).toBe(true);
    expect(isInside("/repository", "/repository/state")).toBe(true);
    expect(isInside("/repository", "/repository/..state")).toBe(true);
    expect(isInside("/repository", "/repository-state")).toBe(false);
    expect(isInside("/repository", "/state")).toBe(false);
  });

  it("is created for the user alone, outside the repository", () => {
    const base = folder();
    const state = join(base, "state", "freelens-capi-extension");

    mkdirSync(join(base, "repository"));
    preparePrivateFolder(state, join(base, "repository"));
    expect(statSync(state).mode & 0o777).toBe(0o700);
  });

  it.each([
    ["inside the repository", "repository/..state"],
    ["that is the repository itself", "repository"],
  ])("refuses a folder %s", (_case, path) => {
    const base = folder();

    mkdirSync(join(base, "repository"));
    expect(() => preparePrivateFolder(join(base, path), join(base, "repository"))).toThrow(/is inside the repository/);
  });

  it("refuses a symbolic link", () => {
    const base = folder();

    mkdirSync(join(base, "repository"));
    mkdirSync(join(base, "elsewhere"));
    symlinkSync(join(base, "elsewhere"), join(base, "state"));
    expect(() => preparePrivateFolder(join(base, "state"), join(base, "repository"))).toThrow(/is a symbolic link/);
  });
});

describe("the lock of a run", () => {
  const alive = (live: number[]) => (pid: number) => live.includes(pid);

  it("is taken when it is free, and released by its holder only", () => {
    const state = folder();
    const release = takeLock(state, 1001, alive([1001]));

    expect(readFileSync(join(state, "run.lock"), "utf8")).toBe("1001");
    writeFileSync(join(state, "run.lock"), "1002");
    release();
    expect(readFileSync(join(state, "run.lock"), "utf8")).toBe("1002");
  });

  it("is refused while another run holds it", () => {
    const state = folder();

    writeFileSync(join(state, "run.lock"), "1002");
    expect(() => takeLock(state, 1001, alive([1001, 1002]))).toThrow(/process 1002, is going on/);
  });

  it("is taken over from a run that is gone, and the takeover is left free", () => {
    const state = folder();

    writeFileSync(join(state, "run.lock"), "1002");
    takeLock(state, 1001, alive([1001]))();
    expect(existsSync(join(state, "run.lock"))).toBe(false);
    expect(existsSync(join(state, "run.lock.takeover"))).toBe(false);
  });

  it("is not taken over while another run takes it over", () => {
    const state = folder();

    writeFileSync(join(state, "run.lock"), "1002");
    writeFileSync(join(state, "run.lock.takeover"), "1003");
    expect(() => takeLock(state, 1001, alive([1001, 1003]))).toThrow(/is taking over the lock of process 1002/);
    expect(readFileSync(join(state, "run.lock"), "utf8")).toBe("1002");
  });

  it("names a takeover left by a run that is gone, to be removed by hand", () => {
    const state = folder();

    writeFileSync(join(state, "run.lock"), "1002");
    writeFileSync(join(state, "run.lock.takeover"), "1003");
    expect(() => takeLock(state, 1001, alive([1001]))).toThrow(/names process 1003, which is gone: remove it/);
  });
});

describe("the kubeconfig of the user", () => {
  it("is KUBECONFIG or ~/.kube/config, leaving out the files of the scripts", () => {
    expect(kubeconfigFiles({}, "/home/user", "/state")).toEqual(["/home/user/.kube/config"]);
    expect(kubeconfigFiles({ KUBECONFIG: "/a:/state/tier/kubeconfig::/b" }, "/home/user", "/state")).toEqual([
      "/a",
      "/b",
    ]);
  });

  it("is reported when a run changed it, created it or removed it", () => {
    const base = folder();
    const files = ["changed", "created", "removed", "kept"].map((name) => join(base, name));

    writeFileSync(files[0], "before");
    writeFileSync(files[2], "before");
    writeFileSync(files[3], "before");

    const before = fingerprints(files);

    writeFileSync(files[0], "after");
    writeFileSync(files[1], "after");
    rmSync(files[2]);
    expect(changedFiles(before, fingerprints(files))).toEqual(files.slice(0, 3));
  });
});

describe("the environment of a command", () => {
  const environment = childEnvironment(
    {
      PATH: "/usr/bin",
      HOME: "/home/user",
      DOCKER_HOST: "unix:///var/run/docker.sock",
      KUBECONFIG: "/home/user/.kube/production",
      EXP_MACHINE_POOL: "false",
      CLUSTER_TOPOLOGY: "false",
      HTTPS_PROXY: "http://proxy:3128",
    },
    "/state/kubeconfig",
    "/state/cache/kubectl",
    { CLUSTER_TOPOLOGY: "true" },
  );

  it("passes what finds the tools and the local Docker", () => {
    expect(environment).toMatchObject({
      PATH: "/usr/bin",
      HOME: "/home/user",
      DOCKER_HOST: "unix:///var/run/docker.sock",
    });
  });

  it("names the kubeconfig of the scripts, turns kuberc off, and passes nothing else of the user", () => {
    expect(environment).toEqual({
      PATH: "/usr/bin",
      HOME: "/home/user",
      DOCKER_HOST: "unix:///var/run/docker.sock",
      KUBECONFIG: "/state/kubeconfig",
      KUBECACHEDIR: "/state/cache/kubectl",
      KUBERC: "off",
      CLUSTER_TOPOLOGY: "true",
    });
  });
});

describe("the containers of a workload cluster", () => {
  function container(name: string, role: string, workload = "freelens-capi-md"): Record<string, any> {
    return {
      Id: sha256(Buffer.from(name)),
      Name: `/${name}`,
      Config: { Labels: { "io.x-k8s.kind.cluster": workload, "io.x-k8s.kind.role": role } },
    };
  }

  const made = [
    container("freelens-capi-md-lb", "external-load-balancer"),
    container("freelens-capi-md-4f2f2-8fn8l", "control-plane"),
    container("freelens-capi-md-md-0-hcmqb-49vxj-6bgh8", "worker"),
  ];

  it("are the containers that the development provider made for it", () => {
    expect(workloadContainerIds(made, "freelens-capi-md")).toEqual(made.map((item) => item.Id));
    expect(
      workloadContainerIds(
        [container("freelens-capi-mp-worker-wywpm2", "worker", "freelens-capi-mp")],
        "freelens-capi-mp",
      ),
    ).toHaveLength(1);
  });

  it.each([
    ["another name", container("database", "worker")],
    ["another role", container("freelens-capi-md-x7k2p-9qz4r", "registry")],
    ["the label of another cluster", container("freelens-capi-md-x7k2p-9qz4r", "worker", "freelens-capi-mp")],
    ["a node that kind named", container("freelens-capi-md-control-plane", "control-plane")],
    ["a worker that kind named", container("freelens-capi-md-worker2", "worker")],
    ["a load balancer that kind named", container("freelens-capi-md-external-load-balancer", "external-load-balancer")],
  ])("leave every one in place beside a container with %s", (_case, other) => {
    expect(() => workloadContainerIds([...made, other], "freelens-capi-md")).toThrow(
      /is not one that the development provider makes: every container of freelens-capi-md is left in place/,
    );
  });
});

describe("down", () => {
  const tierOf = (name: string): Tier => ({
    name,
    context: `kind-${name}`,
    folder: `/state/${name}`,
    kubeconfig: `/state/${name}/kubeconfig`,
    record: `/state/${name}/node`,
    dockerSocket: false,
    resources: FIXTURE_RESOURCES,
  });
  const management = tierOf("freelens-capi-management");
  const definitions = tierOf("freelens-capi-definitions");
  const workloads: Workload[] = [
    { name: "freelens-capi-md", flavor: "development", workers: 2, kindnet: true },
    { name: "freelens-capi-mp", flavor: "development-mp", workers: 1, kindnet: false },
  ];

  interface System {
    clusters: string[];
    nodes: Record<string, string>;
    records: Record<string, string>;
    containers: Record<string, string[]>;
    failing?: "docker" | "list" | "delete" | "remove";
  }

  // The system that `down` acts on, which records what it is asked to do.
  function system(setup: System): { operations: DownOperations; done: string[] } {
    const done: string[] = [];
    const operations: DownOperations = {
      localDocker: () => {
        if (setup.failing === "docker") throw new Error("docker info failed with 1: Cannot connect to the daemon");
      },
      kindClusters: () => {
        if (setup.failing === "list") throw new Error("kind cannot reach Docker");
        return [...setup.clusters];
      },
      nodeId: (target) => setup.nodes[target.name],
      recordedNode: (target) => setup.records[target.name],
      deleteCluster: (target) => {
        if (setup.failing === "delete") throw new Error("Docker did not answer");
        done.push(`delete ${target.name}`);
        setup.clusters = setup.clusters.filter((name) => name !== target.name);
      },
      workloadContainers: (workload) => setup.containers[workload.name] ?? [],
      removeContainers: (ids) => {
        if (setup.failing === "remove") throw new Error("Docker did not answer");
        done.push(`remove ${ids.join(" ")}`);
        for (const name of Object.keys(setup.containers)) {
          setup.containers[name] = setup.containers[name].filter((id) => !ids.includes(id));
        }
      },
      forget: (target) => done.push(`forget ${target.name}`),
      // Called for the cluster of the captures of Kamaji alone, which these cases do not give.
      restoreSettings: (target) => done.push(`restore ${target.name}`),
      log: () => undefined,
    };

    return { operations, done };
  }

  const ours = (): System => ({
    clusters: ["freelens-capi-management", "freelens-capi-definitions", "freelens-capi-md", "freelens-capi-mp"],
    nodes: { "freelens-capi-management": "m1", "freelens-capi-definitions": "d1" },
    records: { "freelens-capi-management": "m1", "freelens-capi-definitions": "d1" },
    containers: { "freelens-capi-md": ["a", "b"], "freelens-capi-mp": ["c"] },
  });

  it("deletes the cluster of the real project first, then the definitions and the workload containers", () => {
    const { operations, done } = system(ours());

    takeDown(operations, management, definitions, workloads);
    expect(done).toEqual([
      "delete freelens-capi-management",
      "delete freelens-capi-definitions",
      "remove a b",
      "remove c",
      "forget freelens-capi-management",
      "forget freelens-capi-definitions",
    ]);
  });

  // The cluster with no definition of Cluster API of SPEC-0006, P18 goes with the cluster of the definitions, when the
  // scripts recorded it, and is left in place otherwise.
  it("deletes the other kind clusters of the scripts after the definitions, each only when the state folder records it", () => {
    const bare = tierOf("freelens-capi-bare");
    const recorded = system({
      ...ours(),
      clusters: [...ours().clusters, "freelens-capi-bare"],
      nodes: { ...ours().nodes, "freelens-capi-bare": "b1" },
      records: { ...ours().records, "freelens-capi-bare": "b1" },
    });

    takeDown(recorded.operations, management, definitions, workloads, undefined, [bare]);
    expect(recorded.done).toEqual([
      "delete freelens-capi-management",
      "delete freelens-capi-definitions",
      "delete freelens-capi-bare",
      "remove a b",
      "remove c",
      "forget freelens-capi-management",
      "forget freelens-capi-definitions",
      "forget freelens-capi-bare",
    ]);

    const foreign = system({
      ...ours(),
      clusters: [...ours().clusters, "freelens-capi-bare"],
      nodes: { ...ours().nodes, "freelens-capi-bare": "x9" },
    });

    expect(() => takeDown(foreign.operations, management, definitions, workloads, undefined, [bare])).toThrow(
      /freelens-capi-bare: it is not the kind cluster that the scripts created/,
    );
    expect(foreign.done).not.toContain("delete freelens-capi-bare");
  });

  it("deletes nothing, and keeps the state, when the kind clusters cannot be listed", () => {
    const { operations, done } = system({ ...ours(), failing: "list" });

    expect(() => takeDown(operations, management, definitions, workloads)).toThrow(
      /could not be listed, and nothing was deleted/,
    );
    expect(done).toEqual([]);
  });

  it("deletes nothing, and keeps the state, when Docker is not the local one or does not answer", () => {
    const { operations, done } = system({ ...ours(), failing: "docker" });

    expect(() => takeDown(operations, management, definitions, workloads)).toThrow(
      "Docker is not the local one, or does not answer, and nothing was deleted: docker info failed with 1",
    );
    expect(done).toEqual([]);
  });

  it.each([
    ["a node that this state folder did not record", { records: { "freelens-capi-management": "m1" } }],
    [
      "another node of the same name",
      { nodes: { "freelens-capi-management": "m1", "freelens-capi-definitions": "x9" } },
    ],
  ])("leaves in place a kind cluster with %s, and keeps the state", (_case, change) => {
    const { operations, done } = system({ ...ours(), ...change });

    expect(() => takeDown(operations, management, definitions, workloads)).toThrow(
      /freelens-capi-definitions: it is not the kind cluster that the scripts created from this state folder/,
    );
    expect(done).not.toContain("delete freelens-capi-definitions");
    expect(done.filter((step) => step.startsWith("forget"))).toEqual([]);
  });

  it("leaves in place the containers of a workload cluster when this state folder did not create its cluster", () => {
    const { operations, done } = system({ ...ours(), clusters: [], records: {} });

    expect(() => takeDown(operations, management, definitions, workloads)).toThrow(
      /deleting the containers of freelens-capi-md: this state folder has no record of the cluster of the real project/,
    );
    expect(done).toEqual([]);
  });

  it("tries every step when one fails, reports it, and keeps the state", () => {
    const { operations, done } = system({ ...ours(), failing: "remove" });

    expect(() => takeDown(operations, management, definitions, workloads)).toThrow(
      /deleting the containers of freelens-capi-md: Docker did not answer/,
    );
    expect(done).toEqual(["delete freelens-capi-management", "delete freelens-capi-definitions"]);
  });
});

describe("the command line", () => {
  it.each(COMMAND_NAMES.map((name) => [name]))("accepts %s, with the states it takes", (name) => {
    const argv =
      name === "capture" || name === "fixtures-up"
        ? [name, "paused"]
        : name === "capture-kamaji"
          ? [name, "kamaji-healthy"]
          : name === "upgrade"
            ? [name, "start"]
            : [name];

    expect(parseCommand(argv).name).toBe(name);
  });

  it("takes the states of the fixtures after a command, every one when it is given none, or all", () => {
    expect(parseCommand(["fixtures-up", "paused", "deleting"]).states.map((state) => state.name)).toEqual([
      "paused",
      "deleting",
    ]);
    expect(parseCommand(["fixtures-check"]).states).toEqual(SET_STATES);
    expect(parseCommand(["fixtures-down", "all"]).states).toEqual(SET_STATES);
    expect(parseCommand(["capture", "all"]).states).toEqual(FIXTURE_STATES.filter((state) => state.capture));
    expect(parseCommand(["up"]).states).toEqual([]);
  });

  it.each([
    [[]],
    [["constructor"]],
    [["toString"]],
    [["__proto__"]],
    [["up", "--force"]],
    [["up", "paused"]],
    [["capture"]],
    [["fixtures-up"]],
  ])("refuses %j", (argv) => {
    expect(() => parseCommand(argv)).toThrow(/^Usage: node e2e\/scripts\/environment\.mts/);
  });

  it.each(UPGRADE_STEPS.map((step) => [step]))(
    "takes the step %s of the upgrade, and no state with it (SPEC-0012, Manual verification)",
    (step) => {
      expect(parseCommand(["upgrade", step])).toEqual({
        name: "upgrade",
        states: [],
        kamajiStates: [],
        upgradeStep: step,
      });
    },
  );

  it.each([
    [["upgrade"]],
    [["upgrade", "stop"]],
    [["upgrade", "all"]],
    [["upgrade", "start", "ask"]],
    [["upgrade", "toString"]],
  ])("refuses %j, with the steps of the upgrade", (argv) => {
    expect(() => parseCommand(argv)).toThrow("Usage: pnpm e2e:upgrade <start|defer|ask|resume|end>");
  });

  it("gives a step of the upgrade to no other command", () => {
    for (const argv of [["up"], ["capture", "paused"], ["capture-kamaji", "kamaji-healthy"]]) {
      expect(parseCommand(argv).upgradeStep, argv.join(" ")).toBeUndefined();
    }
  });

  it.each([
    [["capture", "constructor"], /constructor is not a state of the fixtures that the scripts capture/],
    [["capture", "machine-pool-without-machines"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "machine-states"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "control-plane-remediating"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "control-plane-single"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "control-plane-external-etcd"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "health-check-states"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "topology-states"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "topology-failed"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "topology-hook-blocked"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "topology-deferred"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "topology-pending"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "topology-shared-class"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "ip-addresses"], /is not a state of the fixtures that the scripts capture/],
    [["capture", "bootstrap-content"], /is not a state of the fixtures that the scripts capture/],
    [["fixtures-up", "toString"], /toString is not a state of the fixtures: /],
    [["fixtures-down", "paused", "all"], /all is not a state of the fixtures/],
  ])("refuses %j", (argv, error) => {
    expect(() => parseCommand(argv)).toThrow(error);
  });
});

describe("what a session of the real tier makes once", () => {
  it("is made at the first call and kept once it succeeded, and made again at the next call after a failure", async () => {
    let calls = 0;
    const made = onceItSucceeds(async () => {
      calls++;
      if (calls === 1) throw new Error("the first setup failed");
      return `clusterctl ${calls}`;
    });

    await expect(made()).rejects.toThrow(/the first setup failed/);
    expect(await made()).toBe("clusterctl 2");
    expect(await made()).toBe("clusterctl 2");
    expect(calls).toBe(2);
  });
});

describe("the workload cluster that the session of the actions upgrades (SPEC-0025, With the real project)", () => {
  const project = { kubernetesVersion: "v1.37.0", upgradeFromKubernetesVersion: "v1.36.4" } as RealProject;

  it("goes from the one version of the pins to the other, and is made after the deletion of one that is there", async () => {
    const done: string[] = [];
    const workload = await openUpgradeWorkload(
      async () => project,
      async (given) => {
        done.push(`make ${given === project}`);
      },
      async (given, namespace) => {
        done.push(`remove ${given === project} ${namespace}`);
      },
    );

    expect({ from: workload.from, to: workload.to }).toEqual({ from: "v1.36.4", to: "v1.37.0" });
    expect(done).toEqual([]);
    await workload.start();
    expect(done).toEqual(["remove true freelens-capi-upgrade", "make true"]);
    await workload.end();
    expect(done).toEqual(["remove true freelens-capi-upgrade", "make true", "remove true freelens-capi-upgrade"]);
  });

  it("is neither made nor deleted on a project that the checks refuse", async () => {
    const done: string[] = [];
    const note = async () => {
      done.push("done");
    };

    await expect(
      openUpgradeWorkload(
        async () => {
          throw new Error("not the cluster of the scripts");
        },
        note,
        note,
      ),
    ).rejects.toThrow("not the cluster of the scripts");
    expect(done).toEqual([]);
  });
});

describe("the providers of the real project", () => {
  const provider = (type: string, providerName: string, version: string): InventoryProvider => ({
    metadata: { namespace: "capi-system" },
    type,
    providerName,
    version,
  });
  // The release of Cluster API and that of the IPAM provider, two projects (SPEC-0015, P16).
  const versions = { clusterApi: "v1.14.4", ipam: "v1.1.1" };
  const atThePins = [
    provider("CoreProvider", "cluster-api", versions.clusterApi),
    provider("BootstrapProvider", "kubeadm", versions.clusterApi),
    provider("ControlPlaneProvider", "kubeadm", versions.clusterApi),
    provider("InfrastructureProvider", "docker", versions.clusterApi),
    provider("IPAMProvider", "in-cluster", versions.ipam),
    provider("RuntimeExtensionProvider", "test-extension", versions.clusterApi),
  ];
  const but = (type: string, ...others: InventoryProvider[]) => [
    ...atThePins.filter((item) => item.type !== type),
    ...others,
  ];

  it("finds the providers of the pins that the inventory lacks, those of another release and one more (SPEC-0015, P16)", () => {
    expect(providersAgainstPins(atThePins, versions)).toEqual({ missing: [], other: [] });
    expect(providersAgainstPins([], versions).missing.map((item) => [item.type, item.name, item.version])).toEqual(
      atThePins.map((item) => [item.type, item.providerName, item.version]),
    );
    expect(providersAgainstPins(but("CoreProvider"), versions).missing.map((item) => item.type)).toEqual([
      "CoreProvider",
    ]);
    expect(
      providersAgainstPins(
        but("InfrastructureProvider", provider("InfrastructureProvider", "docker", "v1.14.3")),
        versions,
      ),
    ).toEqual({
      missing: [],
      other: ["InfrastructureProvider docker is installed at v1.14.3, and the pins say v1.14.4"],
    });
    expect(
      providersAgainstPins([...atThePins, provider("AddonProvider", "helm", versions.clusterApi)], versions),
    ).toEqual({
      missing: [],
      other: ["AddonProvider helm is installed, and the real project runs no such provider"],
    });
  });

  it("asks the IPAM provider and the runtime extension, each at the release of its own project (SPEC-0015, P16)", () => {
    expect(providersAgainstPins(but("IPAMProvider"), versions)).toEqual({
      missing: [{ type: "IPAMProvider", name: "in-cluster", version: "v1.1.1" }],
      other: [],
    });
    expect(providersAgainstPins(but("RuntimeExtensionProvider"), versions)).toEqual({
      missing: [{ type: "RuntimeExtensionProvider", name: "test-extension", version: "v1.14.4" }],
      other: [],
    });
    expect(
      providersAgainstPins(but("IPAMProvider", provider("IPAMProvider", "in-cluster", versions.clusterApi)), versions)
        .other,
    ).toEqual(["IPAMProvider in-cluster is installed at v1.14.4, and the pins say v1.1.1"]);
    expect(
      providersAgainstPins(
        but("RuntimeExtensionProvider", provider("RuntimeExtensionProvider", "test-extension", versions.ipam)),
        versions,
      ).other,
    ).toEqual(["RuntimeExtensionProvider test-extension is installed at v1.1.1, and the pins say v1.14.4"]);
  });

  it("gives clusterctl each provider that is missing with the option of its type and its own release (SPEC-0015, P16)", () => {
    const wait = ["--wait-providers", "--wait-provider-timeout", "900"];

    expect(initArguments(providersAgainstPins([], versions).missing)).toEqual([
      "init",
      ...["--core", "cluster-api:v1.14.4"],
      ...["--bootstrap", "kubeadm:v1.14.4"],
      ...["--control-plane", "kubeadm:v1.14.4"],
      ...["--infrastructure", "docker:v1.14.4"],
      ...["--ipam", "in-cluster:v1.1.1"],
      ...["--runtime-extension", "test-extension:v1.14.4"],
      ...wait,
    ]);
    expect(initArguments(providersAgainstPins(but("IPAMProvider"), versions).missing)).toEqual([
      "init",
      ...["--ipam", "in-cluster:v1.1.1"],
      ...wait,
    ]);
  });

  it("installs the two from the local repository, each under the label that clusterctl gives it and at its own release (SPEC-0015, P16)", () => {
    const configuration = (ipam?: string) =>
      JSON.parse(
        clusterctlConfiguration("/repository", "/overrides", {
          clusterApi: versions.clusterApi,
          certManager: "v1.21.3",
          ...(ipam ? { ipam } : {}),
        }),
      ).providers as { name: string; type: string; url: string }[];
    const four = configuration();

    expect(four.map(({ type, name }) => `${type} ${name}`)).toEqual([
      "CoreProvider cluster-api",
      "BootstrapProvider kubeadm",
      "ControlPlaneProvider kubeadm",
      "InfrastructureProvider docker",
    ]);
    expect(configuration(versions.ipam)).toEqual([
      ...four,
      {
        name: "in-cluster",
        type: "IPAMProvider",
        url: "/repository/ipam-in-cluster/v1.1.1/ipam-components.yaml",
      },
      {
        name: "test-extension",
        type: "RuntimeExtensionProvider",
        url: "/repository/runtime-extension-test-extension/v1.14.4/runtime-extension-components-development.yaml",
      },
    ]);
    expect(realProjectProviders(versions).map(({ label }) => label)).toEqual([
      "cluster-api",
      "bootstrap-kubeadm",
      "control-plane-kubeadm",
      "infrastructure-docker",
      "ipam-in-cluster",
      "runtime-extension-test-extension",
    ]);
  });

  // A Deployment as clusterctl installs it, its gates in one argument beside the others.
  const deployment = (label: string, gates?: string): ProviderDeployment => ({
    metadata: { labels: { "cluster.x-k8s.io/provider": label } },
    spec: {
      template: {
        spec: { containers: [{ args: ["--leader-elect", ...(gates ? [`--feature-gates=${gates}`] : [])] }] },
      },
    },
  });
  const refused = /does not run with the gate RuntimeSDK.*: take the environment down, and bring it up again$/;
  const withGate = () => [deployment("cluster-api", "ClusterTopology=true,RuntimeSDK=true")];
  const withoutGate = () => [deployment("cluster-api", "ClusterTopology=true,RuntimeSDK=false")];

  it("installs the four with the variable of the gate RuntimeSDK, then the IPAM provider and the runtime extension by an init of their own, each only when it is missing (SPEC-0015, P16)", () => {
    const typesOf = (inits: ReturnType<typeof realProjectInits>) => ({
      core: inits.core?.providers.map((item) => item.type),
      last: inits.last?.providers.map((item) => item.type),
    });
    const four = ["CoreProvider", "BootstrapProvider", "ControlPlaneProvider", "InfrastructureProvider"];
    const two = ["IPAMProvider", "RuntimeExtensionProvider"];
    // Before the core is installed there is no Deployment to read.
    const first = realProjectInits([], versions, () => {
      throw new Error("The Deployments were read before the core is installed");
    });

    expect(typesOf(first)).toEqual({ core: four, last: two });
    expect(first.core?.variables).toEqual({ EXP_RUNTIME_SDK: "true" });
    expect(typesOf(realProjectInits(atThePins, versions, withGate))).toEqual({ core: undefined, last: undefined });
    expect(typesOf(realProjectInits(but("IPAMProvider"), versions, withGate))).toEqual({
      core: undefined,
      last: ["IPAMProvider"],
    });
    expect(typesOf(realProjectInits(but("InfrastructureProvider"), versions, withGate))).toEqual({
      core: ["InfrastructureProvider"],
      last: undefined,
    });
  });

  it("adds nothing to a real project whose core was installed without the gate, or that runs a provider at another release (SPEC-0015, P16)", () => {
    // A real project of before the two: `up` would add them to a core that reads no ExtensionConfig.
    const before = atThePins.slice(0, 4);

    expect(() => realProjectInits(before, versions, withoutGate)).toThrow(refused);
    expect(typeof realProjectInits(before, versions, withGate).last).toBe("object");
    expect(() =>
      realProjectInits(but("IPAMProvider", provider("IPAMProvider", "in-cluster", "v1.0.0")), versions, withGate),
    ).toThrow(/^IPAMProvider in-cluster is installed at v1\.0\.0, .*: take the environment down first$/);
  });

  it("refuses for the captures, the upgrade and the sessions a real project without the gate, then one that lacks a provider, then one with another (SPEC-0015, P16)", () => {
    expect(() => assertRealProject(atThePins, versions, withGate)).not.toThrow();
    // It lacks the two providers as well: `up`, which the other message names, would refuse it.
    expect(() => assertRealProject(atThePins.slice(0, 4), versions, withoutGate)).toThrow(refused);
    expect(() => assertRealProject(but("IPAMProvider"), versions, withGate)).toThrow(
      "The cluster of the real project lacks IPAMProvider in-cluster: run pnpm e2e:cluster:up first",
    );
    expect(() =>
      assertRealProject([...atThePins, provider("AddonProvider", "helm", "v1.0.0")], versions, withGate),
    ).toThrow(/^AddonProvider helm is installed, .*: take the environment down, and bring it up again$/);
  });

  it("writes in the local repository every file that the configuration of clusterctl names, with the metadata of its own release beside it (SPEC-0015, P16; SPEC-0028, P3)", () => {
    const certManager = "v1.21.3";
    const kamaji = "v0.99.0";

    for (const own of [{ ipam: versions.ipam }, { kamaji }]) {
      const given = { clusterApi: versions.clusterApi, certManager, ...own };
      const written = repositoryFiles(given).map(({ folder, file, release }) => [`/${folder}/${file}`, release]);
      const releases = Object.fromEntries(written) as Record<string, string>;
      const configuration = JSON.parse(clusterctlConfiguration("", "/overrides", given)) as {
        providers: { type: string; name: string; url: string }[];
        "cert-manager": { url: string };
      };
      const named = configuration.providers.map(({ type, name, url }) => [
        `${type} ${name}`,
        releases[url],
        releases[url.replace(/[^/]+$/, "metadata.yaml")],
      ]);

      expect(releases[configuration["cert-manager"].url]).toBe("certManager");
      expect(named).toEqual([
        ["CoreProvider cluster-api", "clusterApi", "clusterApi"],
        ["BootstrapProvider kubeadm", "clusterApi", "clusterApi"],
        ["ControlPlaneProvider kubeadm", "clusterApi", "clusterApi"],
        ["InfrastructureProvider docker", "clusterApi", "clusterApi"],
        ...("ipam" in own
          ? [
              ["IPAMProvider in-cluster", "ipam", "ipam"],
              ["RuntimeExtensionProvider test-extension", "clusterApi", "clusterApi"],
            ]
          : [["ControlPlaneProvider kamaji", "kamaji", "kamaji"]]),
      ]);
      // No file twice, and beside those that the configuration names only the three templates that `up` generates from.
      expect(new Set(written.map(([path]) => path)).size).toBe(written.length);
      expect(
        written
          .map(([path]) => path)
          .filter(
            (path) =>
              !path.endsWith("/metadata.yaml") &&
              path !== configuration["cert-manager"].url &&
              !configuration.providers.some(({ url }) => url === path),
          ),
      ).toEqual(
        [
          "cluster-template-development.yaml",
          "cluster-template-development-mp.yaml",
          "clusterclass-quick-start.yaml",
        ].map((file) => `/infrastructure-docker/${versions.clusterApi}/${file}`),
      );
    }
  });

  it("refuses a real project whose core manager runs without the gate RuntimeSDK (SPEC-0015, P16)", () => {
    expect(
      runtimeSdkProblem([
        deployment("bootstrap-kubeadm", "MachinePool=true"),
        deployment("cluster-api", "ClusterTopology=true,RuntimeSDK=true,InPlaceUpdates=false"),
      ]),
    ).toBeUndefined();
    expect(runtimeSdkProblem([deployment("cluster-api", "ClusterTopology=true,RuntimeSDK=false")])).toMatch(refused);
    expect(runtimeSdkProblem([deployment("cluster-api", "ClusterTopology=true")])).toMatch(refused);
    expect(runtimeSdkProblem([deployment("cluster-api")])).toMatch(refused);
    // The gate of another provider is not that of the core.
    expect(
      runtimeSdkProblem([
        deployment("cluster-api", "RuntimeSDK=false"),
        deployment("runtime-extension-test-extension", "RuntimeSDK=true"),
      ]),
    ).toMatch(refused);
    expect(runtimeSdkProblem([])).toMatch(refused);
  });
});

describe("the host", () => {
  const instances = "fs.inotify.max_user_instances";
  const watches = "fs.inotify.max_user_watches";

  it("raises only the limits of inotify that are lower than the workload clusters need", () => {
    // 128 instances, the default of some systems, where the nodes of the workload clusters exit as they start.
    expect(inotifySettings({ [instances]: 128, [watches]: INOTIFY_LIMITS[watches] })).toEqual([
      `${instances}=${INOTIFY_LIMITS[instances]}`,
    ]);
    expect(inotifySettings({ [instances]: INOTIFY_LIMITS[instances], [watches]: 65536 })).toEqual([
      `${watches}=${INOTIFY_LIMITS[watches]}`,
    ]);
    expect(inotifySettings({ [instances]: 2 ** 20, [watches]: 2 ** 22 })).toEqual([]);
    expect(inotifySettings({})).toHaveLength(2);
  });

  it("takes the clusterctl of the system, and refuses a system the pins have none for", () => {
    expect(clusterctlAsset("linux", "x64")).toBe("clusterctl-linux-amd64");
    expect(clusterctlAsset("darwin", "arm64")).toBe("clusterctl-darwin-arm64");
    expect(() => clusterctlAsset("win32", "x64")).toThrow(/not on win32 x64/);
    expect(() => clusterctlAsset("linux", "ppc64")).toThrow(/not on linux ppc64/);
  });
});

describe("the files of a release", () => {
  const definition = (name: string, apiVersion = "apiextensions.k8s.io/v1") =>
    `apiVersion: ${apiVersion}\nkind: CustomResourceDefinition\nmetadata:\n  name: ${name}\nspec:\n  names:\n    kind: Cluster\n`;

  it("keeps the definitions, as they are, and nothing else", () => {
    const release = [
      "apiVersion: v1\nkind: Namespace\nmetadata:\n  name: capi-system\n",
      definition("clusters.cluster.x-k8s.io"),
      "apiVersion: cert-manager.io/v1\nkind: Certificate\nmetadata:\n  name: capi-serving-cert\n",
      definition("machines.cluster.x-k8s.io"),
    ].join("---\n");

    expect(customResourceDefinitions(release)).toEqual([
      definition("clusters.cluster.x-k8s.io"),
      definition("machines.cluster.x-k8s.io"),
    ]);
    expect(customResourceDefinitions(`---\n${definition("providers.clusterctl.cluster.x-k8s.io")}`)).toEqual([
      definition("providers.clusterctl.cluster.x-k8s.io"),
    ]);
  });

  it("writes the two kinds of pool of the test environment, one with a contract label and one without, whose storage version is not the served one of the highest priority (SPEC-0015, P4, P15)", () => {
    const written = ipamPoolDefinitions();
    const read = written.map((text) => parseDocuments(text) as Record<string, any>[]);

    // As up-definitions joins them with those of the releases: one document each, with its separator.
    expect(customResourceDefinitions(written.join("---\n"))).toEqual(written);
    expect(written.map(definitionName)).toEqual([`addresspools.${IPAM_POOL_GROUP}`, `prefixpools.${IPAM_POOL_GROUP}`]);
    expect(
      read.map(([{ metadata, spec }]) => ({
        labels: metadata.labels,
        names: spec.names,
        scope: spec.scope,
        versions: spec.versions.map(({ name, served, storage }: Record<string, unknown>) => [name, served, storage]),
      })),
    ).toEqual([
      {
        labels: { "cluster.x-k8s.io/v1beta2": "v1alpha1" },
        names: {
          kind: "AddressPool",
          listKind: "AddressPoolList",
          plural: "addresspools",
          singular: "addresspool",
        },
        scope: "Namespaced",
        versions: [["v1alpha1", true, true]],
      },
      {
        labels: undefined,
        names: { kind: "PrefixPool", listKind: "PrefixPoolList", plural: "prefixpools", singular: "prefixpool" },
        scope: "Namespaced",
        versions: [
          ["v1alpha1", true, true],
          ["v1beta1", true, false],
        ],
      },
    ]);
    for (const [definition] of read) {
      for (const version of definition.spec.versions) {
        expect(version.subresources, version.name).toEqual({ status: {} });
        // A condition as every object of Cluster API holds it, one for each type.
        expect(version.schema.openAPIV3Schema.properties.status.properties.conditions).toMatchObject({
          items: { required: ["lastTransitionTime", "message", "reason", "status", "type"] },
          "x-kubernetes-list-map-keys": ["type"],
        });
      }
    }
    // Each at its storage version, as the scripts read it.
    expect(IPAM_POOL_RESOURCES).toEqual(
      read.map(([{ spec }]) => {
        const stored = spec.versions.find((version: Record<string, unknown>) => version.storage);

        return `${spec.names.plural}.${stored.name}.${spec.group}`;
      }),
    );
  });

  it("refuses two documents with no separator between them", () => {
    expect(() =>
      customResourceDefinitions(`${definition("clusters.cluster.x-k8s.io")}${definition("machines.cluster.x-k8s.io")}`),
    ).toThrow(/has 2 kinds/);
  });

  it("refuses a definition of another version of the API", () => {
    expect(() =>
      customResourceDefinitions(definition("clusters.cluster.x-k8s.io", "apiextensions.k8s.io/v1beta1")),
    ).toThrow(/is not apiextensions\.k8s\.io\/v1/);
  });

  it("keeps the definitions of the folder crds of a chart, as they are, in the order of their paths, and nothing else (SPEC-0004, P29)", () => {
    const files = new Map([
      ["chart/Chart.yaml", Buffer.from("apiVersion: v2\nname: chart\n")],
      ["chart/crds/b-crd.yaml", Buffer.from(definition("bs.example.com"))],
      ["chart/crds/a-crd.yaml", Buffer.from(`---\n${definition("as.example.com")}`)],
      ["chart/crds/README.md", Buffer.from("kind: CustomResourceDefinition\n")],
      ["chart/templates/crd.yaml", Buffer.from(definition("templates.example.com"))],
      ["other/crds/c-crd.yaml", Buffer.from(definition("cs.example.com"))],
    ]);

    expect(chartDefinitions(files, "chart")).toEqual([definition("as.example.com"), definition("bs.example.com")]);
    expect(() =>
      chartDefinitions(new Map([...files].filter(([path]) => !path.startsWith("chart/crds/"))), "chart"),
    ).toThrow(/The chart chart has no definition in its folder crds/);
  });

  it("names a definition by the name of its metadata, which kubectl applies and deletes it by, and not by a label of that name (SPEC-0004, P29)", () => {
    const named = [
      "apiVersion: apiextensions.k8s.io/v1",
      "kind: CustomResourceDefinition",
      "metadata:",
      "  annotations:",
      "    controller-gen.kubebuilder.io/version: v0.16.3",
      "  labels:",
      "    name: not-this-one",
      "",
      "  name: sveltosclusters.lib.projectsveltos.io",
      "spec:",
      "  group: lib.projectsveltos.io",
      "",
    ].join("\n");

    expect(definitionName(named)).toBe("sveltosclusters.lib.projectsveltos.io");
    expect(definitionName(definition("as.example.com"))).toBe("as.example.com");
    // Four spaces, as the chart of Sveltos indents its definitions.
    expect(definitionName(named.replaceAll(/^( +)/gm, "$1$1"))).toBe("sveltosclusters.lib.projectsveltos.io");
    expect(() =>
      definitionName("apiVersion: apiextensions.k8s.io/v1\nkind: CustomResourceDefinition\nspec:\n  name: x\n"),
    ).toThrow(/A definition has no name in its metadata/);
  });

  it("puts the CIDRs of the workload clusters in the kindnet manifest, and refuses one it cannot complete", () => {
    const manifest = "        - name: POD_SUBNET\n          value: '${DOCKER_POD_CIDRS},${DOCKER_POD_IPV6_CIDRS}'\n";

    expect(kindnetManifest(manifest)).toBe(
      "        - name: POD_SUBNET\n          value: '192.168.0.0/16,fd00:100:96::/48'\n",
    );
    expect(() => kindnetManifest(manifest.replace("${DOCKER_POD_IPV6_CIDRS}", "fd00::/48"))).toThrow(
      /does not have \$\{DOCKER_POD_IPV6_CIDRS\}/,
    );
    expect(() => kindnetManifest(`${manifest}  image: \${KINDNET_IMAGE}\n`)).toThrow(
      /a variable that the scripts do not set/,
    );
  });

  it("applies kindnet to the Clusters that have the label that the scripts give", () => {
    const [, clusterResourceSet] = JSON.parse(kindnetResources("kind: DaemonSet\n", "default")).items;
    const [key, value] = kindnetLabelArgument().split("=");

    expect(clusterResourceSet.spec.clusterSelector.matchLabels).toEqual({ [key]: value });
    expect({ [KINDNET_LABEL.key]: KINDNET_LABEL.value }).toEqual({ [key]: value });
  });
});

// A KubeadmConfig of a worker, as the API server returns it, with the fields that A3 of SPEC-0001 forbids
// showing; every secret of it is made up.
function capturedKubeadmConfig(): KubeObject {
  return {
    apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
    kind: "KubeadmConfig",
    metadata: {
      name: "workload-md-0-abcde-fghij",
      namespace: "workload",
      uid: "0d7e1b9c-5b7f-4b8e-9a51-6c2f0c2d8e11",
      resourceVersion: "123456",
      generation: 2,
      creationTimestamp: "2026-11-22T13:00:00Z",
      labels: { "cluster.x-k8s.io/cluster-name": "workload" },
      annotations: {
        "kubectl.kubernetes.io/last-applied-configuration": '{"spec":{"users":[{"passwd":"made-up"}]}}',
        "machine.cluster.x-k8s.io/certificates-expiry": "2027-11-22T13:00:00Z",
      },
      ownerReferences: [
        {
          apiVersion: "cluster.x-k8s.io/v1beta2",
          kind: "Machine",
          name: "workload-md-0-abcde-fghij",
          uid: "f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a5b",
          controller: true,
          blockOwnerDeletion: true,
        },
      ],
      managedFields: [{ manager: "manager", operation: "Update", time: "2026-11-22T13:00:01Z" }],
    },
    spec: {
      files: [{ path: "/etc/example.conf", permissions: "0600", content: "made-up: secret\n" }],
      users: [{ name: "operator", passwd: "made-up" }],
      joinConfiguration: {
        discovery: {
          bootstrapToken: {
            apiServerEndpoint: "172.18.0.3:6443",
            caCertHashes: [`sha256:${"a".repeat(64)}`],
            token: "madeup.madeupmadeupmade",
          },
          tlsBootstrapToken: "madeup.madeupmadeupmade",
        },
        nodeRegistration: { kubeletExtraArgs: [{ name: "eviction-hard", value: "nodefs.available<0%" }] },
      },
    },
    status: {
      observedGeneration: 2,
      dataSecretName: "workload-md-0-abcde-fghij",
      initialization: { dataSecretCreated: true },
      conditions: [
        {
          type: "Ready",
          status: "True",
          reason: "Ready",
          observedGeneration: 2,
          lastTransitionTime: "2026-11-22T13:00:30Z",
        },
      ],
    },
  };
}

describe("the shift of the times of a fixture", () => {
  it("moves a time by whole seconds, across a day and a year, as Kubernetes writes it", () => {
    expect(shiftTime("2026-11-22T13:19:10Z", -60)).toBe("2026-11-22T13:18:10Z");
    expect(shiftTime("2026-01-01T00:00:30Z", -60)).toBe("2025-12-31T23:59:30Z");
    expect(shiftTime("2026-11-22T13:19:10Z", 86_400 * 365)).toBe("2027-11-22T13:19:10Z");
  });

  it("keeps the fraction of a time, and writes an offset in UTC", () => {
    expect(shiftTime("2026-11-22T13:19:10.123456Z", 1)).toBe("2026-11-22T13:19:11.123456Z");
    expect(shiftTime("2026-11-22T14:19:10+01:00", 0)).toBe("2026-11-22T13:19:10Z");
  });

  it("refuses a value that is not a time, and a shift of a part of a second", () => {
    expect(() => shiftTime("2026-11-22", 1)).toThrow(/is not a time that the scripts move/);
    expect(() => shiftTime("2026-02-30T00:00:00Z", 1)).toThrow(/is not a time that the scripts move/);
    expect(() => shiftTime("2026-11-22T13:19:10Z", 0.5)).toThrow(/is not a time that the scripts move/);
    expect(isTime("2026-11-22T13:19:10Z")).toBe(true);
    expect(isTime("v1.37.0")).toBe(false);
  });

  it("moves every time of an object, wherever it is, and nothing else", () => {
    const moved = shiftTimes(capturedKubeadmConfig(), 3600);

    expect(moved.metadata.creationTimestamp).toBe("2026-11-22T14:00:00Z");
    expect(moved.metadata.annotations?.["machine.cluster.x-k8s.io/certificates-expiry"]).toBe("2027-11-22T14:00:00Z");
    expect(moved.metadata.managedFields).toEqual([
      { manager: "manager", operation: "Update", time: "2026-11-22T14:00:01Z" },
    ]);
    expect((moved.status?.conditions as { lastTransitionTime: string }[])[0].lastTransitionTime).toBe(
      "2026-11-22T14:00:30Z",
    );
    // What is not a time stays as it is: names, versions, counts, keys.
    expect({ ...moved, metadata: {}, status: {} }).toEqual({ ...capturedKubeadmConfig(), metadata: {}, status: {} });
    expect(moved.status?.observedGeneration).toBe(2);
  });

  it("gives back the times of the file when the run moves them there and the read back moves them home", () => {
    const fixture = cleanObject(capturedKubeadmConfig(), -3600).object;

    expect(shiftTimes(shiftTimes(fixture, 12_345_678), -12_345_678)).toEqual(fixture);
  });

  it("finds a time inside a text, which no shift reaches", () => {
    expect(
      timesInsideText({ status: { conditions: [{ message: "since 2026-11-22T13:19:10Z", reason: "Ready" }] } }),
    ).toEqual([".status.conditions[0].message"]);
    expect(timesInsideText(capturedKubeadmConfig())).toEqual([]);
  });
});

describe("the cleaning of a captured object", () => {
  const capturedAt = "2026-11-22T13:05:00Z";
  const seconds = secondsBetween(capturedAt, CAPTURE_TIME);

  it("leaves out what the API server adds, and keeps every time as its offset from the capture", () => {
    const { object } = cleanObject(capturedKubeadmConfig(), seconds);

    expect(object.metadata).toEqual({
      name: "workload-md-0-abcde-fghij",
      namespace: "workload",
      creationTimestamp: "2025-12-31T23:55:00Z",
      labels: { "cluster.x-k8s.io/cluster-name": "workload" },
      annotations: { "machine.cluster.x-k8s.io/certificates-expiry": "2026-12-31T23:55:00Z" },
      ownerReferences: [
        {
          apiVersion: "cluster.x-k8s.io/v1beta2",
          kind: "Machine",
          name: "workload-md-0-abcde-fghij",
          controller: true,
          blockOwnerDeletion: true,
        },
      ],
    });
    expect(object.status).toEqual({
      observedGeneration: 1,
      dataSecretName: "workload-md-0-abcde-fghij",
      initialization: { dataSecretCreated: true },
      conditions: [
        {
          type: "Ready",
          status: "True",
          reason: "Ready",
          observedGeneration: 1,
          lastTransitionTime: "2025-12-31T23:55:30Z",
        },
      ],
    });
  });

  it("leaves out what A3 of SPEC-0001 forbids showing, and says where", () => {
    const { object, leftOut } = cleanObject(capturedKubeadmConfig(), seconds);

    expect(object.spec).toEqual({
      files: [{ path: "/etc/example.conf", permissions: "0600" }],
      users: [{ name: "operator" }],
      joinConfiguration: {
        discovery: {
          bootstrapToken: { apiServerEndpoint: "172.18.0.3:6443", caCertHashes: [`sha256:${"a".repeat(64)}`] },
        },
        nodeRegistration: { kubeletExtraArgs: [{ name: "eviction-hard", value: "nodefs.available<0%" }] },
      },
    });
    expect(leftOut).toEqual([
      "spec.files[0].content",
      "spec.users[0].passwd",
      "spec.joinConfiguration.discovery.bootstrapToken.token",
      "spec.joinConfiguration.discovery.tlsBootstrapToken",
    ]);
    expect(JSON.stringify(object)).not.toMatch(/made-?up/);
  });

  it.each([
    ["KubeadmConfigTemplate", "bootstrap.cluster.x-k8s.io/v1beta2", ["spec", "template", "spec"]],
    ["KubeadmControlPlane", "controlplane.cluster.x-k8s.io/v1beta2", ["spec", "kubeadmConfigSpec"]],
    [
      "KubeadmControlPlaneTemplate",
      "controlplane.cluster.x-k8s.io/v1beta2",
      ["spec", "template", "spec", "kubeadmConfigSpec"],
    ],
  ])("leaves out the same of a %s, and the tokens and credentials of a kubeconfig", (kind, apiVersion, path) => {
    const configuration = {
      files: [{ path: "/etc/example.conf", content: "made-up" }],
      initConfiguration: { bootstrapTokens: [{ token: "madeup.madeupmadeupmade", ttlSeconds: 900 }] },
      joinConfiguration: {
        discovery: {
          file: {
            kubeConfigPath: "/etc/kubernetes/discovery.conf",
            kubeConfig: {
              user: {
                authProvider: { name: "example", config: { secret: "made-up" } },
                exec: { command: "example", env: [{ name: "TOKEN", value: "made-up" }] },
              },
            },
          },
        },
      },
    };
    let fields: Record<string, unknown> = configuration;

    for (const key of [...path].reverse()) fields = { [key]: fields };

    const { object, leftOut } = cleanObject(
      { apiVersion, kind, metadata: { name: "example", namespace: "workload" }, ...fields },
      0,
    );
    const where = path.join(".");

    expect(JSON.stringify(object)).not.toMatch(/made-?up/);
    expect(leftOut).toEqual([
      `${where}.files[0].content`,
      `${where}.initConfiguration.bootstrapTokens`,
      `${where}.joinConfiguration.discovery.file.kubeConfig.user.authProvider.config`,
      `${where}.joinConfiguration.discovery.file.kubeConfig.user.exec.env`,
    ]);
  });

  // A marked text is no secret: a set written by hand holds one in the very fields that A3 forbids showing, for the
  // check that looks for it in the views (SPEC-0014, "Safety", 3).
  it("keeps a text that starts with a mark in the fields of A3, and leaves out any other, one that holds a mark after its start included", () => {
    const holding = (text: string): KubeObject => ({
      apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
      kind: "KubeadmConfig",
      metadata: { name: "example", namespace: "workload" },
      spec: {
        files: [{ path: "/etc/example.conf", content: text }],
        users: [{ name: "operator", passwd: text }],
        joinConfiguration: { discovery: { bootstrapToken: { token: text } } },
      },
    });
    const everyField = [
      "spec.files[0].content",
      "spec.users[0].passwd",
      "spec.joinConfiguration.discovery.bootstrapToken.token",
    ];

    expect(cleanObject(holding(`${MARK}text`), 0)).toEqual({ object: holding(`${MARK}text`), leftOut: [] });
    for (const text of ["made-up", `made-up ${MARK}text`, ` ${MARK}text`, "", "never-shown"]) {
      const { object, leftOut } = cleanObject(holding(text), 0);

      expect(leftOut, JSON.stringify(text)).toEqual(everyField);
      expect(object.spec).toEqual({
        files: [{ path: "/etc/example.conf" }],
        users: [{ name: "operator" }],
        joinConfiguration: { discovery: { bootstrapToken: {} } },
      });
    }
    // The bootstrap tokens go whole, whatever they hold, and so does what is no text.
    const tokens = holding(`${MARK}text`);

    tokens.spec = { initConfiguration: { bootstrapTokens: [`${MARK}text`] }, files: [{ content: [`${MARK}text`] }] };
    expect(cleanObject(tokens, 0).leftOut).toEqual(["spec.files[0].content", "spec.initConfiguration.bootstrapTokens"]);
  });

  it("keeps nothing that kubelet tells of the machine of the capture, and the identifiers of each container", () => {
    const machine: KubeObject = {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Machine",
      metadata: { name: "workload-md-0-abcde-fghij", namespace: "workload" },
      status: {
        nodeInfo: {
          architecture: "amd64",
          bootID: "68d1d970-6d40-45ec-ab3c-f600248273d6",
          kernelVersion: "6.18.0-a-kernel-of-the-host",
          machineID: "0ba0c7d463df4a778885995cfed55f28",
          systemUUID: "0ba0c7d463df4a778885995cfed55f28",
          swap: { capacity: 8_589_934_592 },
        },
      },
    };

    expect(cleanObject(machine, 0).object.status?.nodeInfo).toEqual({
      architecture: "amd64",
      bootID: HOST_BOOT_ID,
      kernelVersion: HOST_KERNEL,
      machineID: "0ba0c7d463df4a778885995cfed55f28",
      systemUUID: "0ba0c7d463df4a778885995cfed55f28",
    });
  });

  it("writes in a DevMachineTemplate the capacity of the fixtures, in place of that of the host of the capture", () => {
    const template = (status?: Record<string, unknown>): KubeObject => ({
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      kind: "DevMachineTemplate",
      metadata: { name: "workload-md-0", namespace: "workload" },
      spec: { template: { spec: {} } },
      ...(status ? { status } : {}),
    });

    expect(HOST_CAPACITY).toEqual({ cpu: "4", memory: "8Gi" });
    expect(cleanObject(template({ capacity: { cpu: "32", memory: "131072Mi" } }), 0).object.status).toEqual({
      capacity: HOST_CAPACITY,
    });
    // A template that its controller has not reconciled yet has no capacity, and gets none.
    expect(cleanObject(template(), 0).object.status).toBeUndefined();
    expect(cleanObject(template({}), 0).object.status).toEqual({});
    // A kind that the development provider no longer has.
    expect(holdsHostCapacity(template())).toBe(true);
    expect(holdsHostCapacity({ ...template(), kind: "DockerMachineTemplate" })).toBe(false);
  });

  it("keeps the finalizers of the project, without the one of the scripts", () => {
    const captured = capturedKubeadmConfig();

    captured.metadata.finalizers = ["machine.cluster.x-k8s.io", FIXTURE_FINALIZER];
    expect(cleanObject(captured, 0).object.metadata.finalizers).toEqual(["machine.cluster.x-k8s.io"]);
    captured.metadata.finalizers = [FIXTURE_FINALIZER];
    expect(cleanObject(captured, 0).object.metadata.finalizers).toBeUndefined();
  });

  it.each([
    [
      "observed at its generation",
      { generation: 5, deleting: false },
      { observed: 5, conditions: [5, 5] },
      undefined,
      [1, 1, 1],
    ],
    [
      "paused, whose status is of the generation before",
      { generation: 3, deleting: false },
      { observed: 2, conditions: [2, 3] },
      2,
      [1, 1, 2],
    ],
    [
      "deleting, observed at its generation",
      { generation: 4, deleting: true },
      { observed: 4, conditions: [4] },
      2,
      [2, 2],
    ],
    [
      "deleting, and observed before its deletion",
      { generation: 4, deleting: true },
      { observed: 3, conditions: [3] },
      2,
      [1, 1],
    ],
    ["with no status", { generation: 7, deleting: false }, undefined, undefined, []],
  ])(
    "keeps the generation of an object %s as its distance from what its status observed",
    (_case, { generation, deleting }, observed, expected, expectedObserved) => {
      const captured = capturedKubeadmConfig();

      captured.metadata.generation = generation;
      if (deleting) captured.metadata.deletionTimestamp = "2026-11-22T13:04:00Z";
      captured.status = observed && {
        observedGeneration: observed.observed,
        conditions: observed.conditions.map((value) => ({ type: "Ready", status: "True", observedGeneration: value })),
      };

      const { object } = cleanObject(captured, 0);
      const status = object.status as
        | { observedGeneration: number; conditions: { observedGeneration: number }[] }
        | undefined;

      expect(object.metadata.generation).toBe(expected);
      expect(
        status ? [status.observedGeneration, ...status.conditions.map((item) => item.observedGeneration)] : [],
      ).toEqual(expectedObserved);
    },
  );

  it("refuses a status that observed a generation after the one of its object, and a Secret", () => {
    const captured = capturedKubeadmConfig();

    captured.metadata.generation = 1;
    expect(() => cleanObject(captured, 0)).toThrow(/observed a generation after its own, 1/);
    expect(() =>
      cleanObject(
        { apiVersion: "v1", kind: "Secret", metadata: { name: "workload-kubeconfig", namespace: "workload" } },
        0,
      ),
    ).toThrow(/is a Secret, which no fixture holds/);
  });

  it("gives back a cleaned object when it cleans it again", () => {
    const { object } = cleanObject(capturedKubeadmConfig(), seconds);

    expect(cleanObject(object, 0)).toEqual({ object, leftOut: [] });
  });
});

// A Cluster and what it owns, as a fixture holds them.
function fixtureObject(kind: string, name: string, owner?: string, fields: Partial<KubeObject> = {}): KubeObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind,
    ...fields,
    metadata: {
      name,
      namespace: "workload",
      ...(owner
        ? {
            ownerReferences: [
              { apiVersion: "cluster.x-k8s.io/v1beta2", kind: owner.split("/")[0], name: owner.split("/")[1] },
            ],
          }
        : {}),
      ...fields.metadata,
    },
  };
}

describe("the apply of a fixture", () => {
  const cluster = fixtureObject("Cluster", "workload");
  const deployment = fixtureObject("MachineDeployment", "workload-md-0", "Cluster/workload");
  const set = fixtureObject("MachineSet", "workload-md-0-abcde", "MachineDeployment/workload-md-0");
  const machine = fixtureObject("Machine", "workload-md-0-abcde-fghij", "MachineSet/workload-md-0-abcde");

  it("creates the owners before their dependents", () => {
    expect(creationLevels([machine, set, cluster, deployment]).map((level) => level.map((item) => item.kind))).toEqual([
      ["Cluster"],
      ["MachineDeployment"],
      ["MachineSet"],
      ["Machine"],
    ]);
  });

  it("refuses an owner that the set does not hold, and owners in a cycle", () => {
    expect(() => creationLevels([machine, set])).toThrow(
      /is owned by cluster\.x-k8s\.io\/MachineDeployment\/workload\/workload-md-0, which the fixture does not hold/,
    );
    expect(() =>
      creationLevels([fixtureObject("Machine", "a", "Machine/b"), fixtureObject("Machine", "b", "Machine/a")]),
    ).toThrow(/make a cycle/);
  });

  it("moves the times to the run, and leaves to the API server the times it writes and the generation", () => {
    const fixture = fixtureObject("Machine", "workload-md-0-abcde-fghij", undefined, {
      metadata: { name: "workload-md-0-abcde-fghij", creationTimestamp: "2025-12-31T23:50:00Z" },
      spec: { rollout: { after: "2025-12-31T23:55:00Z" } },
      status: { lastUpdated: "2025-12-31T23:59:00Z" },
    });
    const plan = applyPlan(fixture, 60);

    expect(plan.create.metadata.creationTimestamp).toBeUndefined();
    expect(plan.create.status).toBeUndefined();
    expect(plan.create.spec).toEqual({ rollout: { after: "2025-12-31T23:56:00Z" } });
    expect(plan.status).toEqual({ lastUpdated: "2026-01-01T00:00:00Z" });
    expect(plan).toMatchObject({ changes: [], deleting: false });
  });

  it("holds a deleting object with the finalizer of the scripts, and counts its deletion as a change", () => {
    const fixture = fixtureObject("Cluster", "workload", undefined, {
      metadata: {
        name: "workload",
        generation: 2,
        finalizers: ["cluster.cluster.x-k8s.io"],
        deletionTimestamp: "2025-12-31T23:58:00Z",
      },
    });
    const plan = applyPlan(fixture, 0);

    expect(plan.create.metadata).toEqual({
      name: "workload",
      namespace: "workload",
      finalizers: ["cluster.cluster.x-k8s.io", FIXTURE_FINALIZER],
    });
    expect(plan).toMatchObject({ changes: [], deleting: true });
  });

  it.each([
    [2, { spec: {} }, [{ spec: { paused: true } }]],
    [3, { spec: { paused: true } }, [{ spec: { paused: null } }, { spec: { paused: true } }]],
  ])(
    "changes a paused Cluster of generation %i back and forth, to give it its generation",
    (generation, create, changes) => {
      const fixture = fixtureObject("Cluster", "workload", undefined, {
        metadata: { name: "workload", generation },
        spec: { paused: true },
      });
      const plan = applyPlan(fixture, 0);

      expect(plan.create.spec).toEqual(create.spec);
      expect(plan.changes).toEqual(changes);
    },
  );

  it("changes a DevMachine of generation 2 once, deep in its spec, to give it its generation", () => {
    const fixture: KubeObject = {
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      kind: "DevMachine",
      metadata: { name: "workload-md-0-abcde-fghij", namespace: "workload", generation: 2 },
      spec: { backend: { docker: { customImage: "kindest/node:v1.37.0" } }, providerID: "docker:////x" },
    };
    const plan = applyPlan(fixture, 0);

    expect(plan.create.spec).toEqual({
      backend: { docker: { customImage: "kindest/node:v1.37.0", bootstrapTimeout: "5m0s" } },
      providerID: "docker:////x",
    });
    expect(plan.changes).toEqual([{ spec: { backend: { docker: { bootstrapTimeout: null } } } }]);
    expect(fixture.spec).toEqual({
      backend: { docker: { customImage: "kindest/node:v1.37.0" } },
      providerID: "docker:////x",
    });
  });

  it.each([
    [2, undefined, ["v1.37.0"], [null]],
    [2, ["v1.36.4", "v1.37.0"], undefined, [["v1.36.4", "v1.37.0"]]],
    [3, ["v1.36.4", "v1.37.0"], ["v1.36.4", "v1.37.0"], [null, ["v1.36.4", "v1.37.0"]]],
  ])(
    "changes the versions of a ClusterClass of generation %i that lists %j, to give it its generation and leave it its own list (SPEC-0012, P15)",
    (generation, versions, created, changes) => {
      const fixture = fixtureObject("ClusterClass", "workload", undefined, {
        metadata: { name: "workload", generation },
        spec: { variables: [], ...(versions === undefined ? {} : { kubernetesVersions: versions }) },
      });
      const plan = applyPlan(fixture, 0);

      expect(plan.create.spec).toEqual({
        variables: [],
        ...(created === undefined ? {} : { kubernetesVersions: created }),
      });
      expect(plan.changes).toEqual(changes.map((kubernetesVersions) => ({ spec: { kubernetesVersions } })));
    },
  );

  it("refuses a generation that the scripts cannot give an object on the first tier", () => {
    expect(() =>
      applyPlan(
        fixtureObject("MachineSet", "workload-md-0-abcde", undefined, { metadata: { name: "x", generation: 2 } }),
        0,
      ),
    ).toThrow(/has generation 2, which the scripts cannot give a MachineSet on the first tier/);
  });

  it("finds an object read back as its file, apart from the times that only the API server writes", () => {
    const file = fixtureObject("Cluster", "workload", undefined, {
      metadata: {
        name: "workload",
        creationTimestamp: "2025-12-31T23:50:00Z",
        deletionTimestamp: "2025-12-31T23:58:00Z",
      },
      status: { phase: "Deleting" },
    });
    const read = structuredClone(file);

    read.metadata.creationTimestamp = "2026-01-01T00:00:02Z";
    read.metadata.deletionTimestamp = "2026-01-01T00:00:03Z";
    expect(roundTripDifferences([file], [read])).toEqual([]);

    delete read.metadata.deletionTimestamp;
    (read.status as { phase: string }).phase = "Provisioned";
    expect(roundTripDifferences([file], [read, machine])).toEqual([
      'cluster.x-k8s.io/Cluster/workload/workload.metadata.deletionTimestamp: "set by the API server", and undefined read back',
      'cluster.x-k8s.io/Cluster/workload/workload.status.phase: "Deleting", and "Provisioned" read back',
      "cluster.x-k8s.io/Machine/workload/workload-md-0-abcde-fghij: read back, and not in the fixture set",
    ]);
    expect(roundTripDifferences([file, machine], [])).toHaveLength(2);
  });

  it("counts a set that failed once, however many failures it has, and says every failure", () => {
    const healthy = { set: "healthy", problems: ["one", "other", "removing it: refused"] };
    const failed = "do not read back as their files, or could not be removed";

    expect(setFailuresMessage([healthy], 26, failed)).toBe(
      [
        "1 of 26 fixture sets do not read back as their files, or could not be removed:",
        "healthy:",
        "  one",
        "  other",
        "  removing it: refused",
      ].join("\n"),
    );
    expect(setFailuresMessage([{ set: "paused", problems: ["refused"] }, healthy], 26, failed).split("\n")).toEqual([
      "2 of 26 fixture sets do not read back as their files, or could not be removed:",
      "paused:",
      "  refused",
      "healthy:",
      "  one",
      "  other",
      "  removing it: refused",
    ]);
    // The check makes its message before it knows whether it needs it.
    expect(() => setFailuresMessage([], 26, failed)).not.toThrow();
  });
});

describe("the workers of a command of the fixtures", () => {
  const workOn = (states: readonly string[]): FixturesWork => ({
    command: "fixtures-up",
    states,
    taken: new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT),
  });

  it("take each state once between them, and go on after one that failed", () => {
    const work = workOn(["healthy", "paused", "deleting", "upgrading"]);
    const taken: string[] = [];
    let second: SetFailure[] = [];

    const first = workOnFixtures(work, (state) => {
      taken.push(`first ${state.name}`);
      if (state.name !== "healthy") return [];

      // While the first worker is on its first state, the second takes the others.
      second = workOnFixtures(work, (other) => {
        taken.push(`second ${other.name}`);
        if (other.name === "paused") throw new Error("refused");
        return [];
      });
      return ["one", "other"];
    });

    expect(taken).toEqual(["first healthy", "second paused", "second deleting", "second upgrading"]);
    expect(first).toEqual([{ set: "healthy", problems: ["one", "other"] }]);
    expect(second).toEqual([{ set: "paused", problems: ["refused"] }]);
  });

  it("start from the file that the commands name, and send the states that failed", async () => {
    const worker = new Worker(new URL("../e2e/scripts/fixtures-worker.mts", import.meta.url), {
      workerData: workOn(["no-such-state"]),
    });

    // The name is refused before any run of kubectl.
    await expect(once(worker, "message")).resolves.toEqual([
      [{ set: "no-such-state", problems: [expect.stringContaining("no-such-state is not a state of the fixtures")] }],
    ]);
  });
});

describe("the YAML of the fixtures", () => {
  const machine = {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: {
      name: "workload-md-0-abcde",
      namespace: "workload",
      labels: { "cluster.x-k8s.io/cluster-name": "workload" },
      finalizers: ["machine.cluster.x-k8s.io"],
    },
    spec: {
      clusterName: "workload",
      providerID: "docker:////workload-md-0-abcde",
      minReadySeconds: 0,
      readinessGates: [],
    },
    status: {
      conditions: [
        {
          type: "Ready",
          status: "True",
          reason: "Ready",
          message: "",
          lastTransitionTime: "2025-12-31T23:55:00Z",
          observedGeneration: 1,
        },
      ],
      phase: "Running",
      nodeRef: { name: "workload-md-0-abcde" },
      deletion: {},
    },
  };
  const text = [
    "apiVersion: cluster.x-k8s.io/v1beta2",
    "kind: Machine",
    "metadata:",
    "  finalizers:",
    "  - machine.cluster.x-k8s.io",
    "  labels:",
    "    cluster.x-k8s.io/cluster-name: workload",
    "  name: workload-md-0-abcde",
    "  namespace: workload",
    "spec:",
    "  clusterName: workload",
    "  minReadySeconds: 0",
    "  providerID: docker:////workload-md-0-abcde",
    "  readinessGates: []",
    "status:",
    "  conditions:",
    '  - lastTransitionTime: "2025-12-31T23:55:00Z"',
    '    message: ""',
    "    observedGeneration: 1",
    "    reason: Ready",
    '    status: "True"',
    "    type: Ready",
    "  deletion: {}",
    "  nodeRef:",
    "    name: workload-md-0-abcde",
    "  phase: Running",
    "",
  ].join("\n");

  it("writes an object as kubectl writes it, keys in order and sequences unindented, and reads it back", () => {
    expect(stringifyDocuments([machine])).toBe(text);
    expect(parseDocuments(text)).toEqual([machine]);
    expect(parseDocuments(stringifyDocuments([machine, machine]))).toEqual([machine, machine]);
  });

  it.each([
    "true",
    "True",
    "yes",
    "On",
    "off",
    "~",
    "null",
    "",
    "1",
    "-2",
    "0755",
    "0x1F",
    "1.0",
    ".inf",
    "1:20",
    "2026-01-01",
    "2026-01-01T00:00:00Z",
    "<<",
    "=",
    " leading",
    "trailing ",
    "* NodeHealthy: Waiting",
    "key: value",
    "a #comment",
    "#hash",
    "- item",
    "{{ .value }}",
    "[list]",
    "&anchor",
    "!tag",
    "|block",
    "'quoted'",
    '"quoted"',
    "%directive",
    "@at",
    "`tick`",
    "ends with:",
    "tab\there",
  ])("quotes %j, which a plain value cannot be", (value) => {
    expect(plainAllowed(value)).toBe(false);
    expect(parseDocuments(stringifyDocuments([{ value }]))).toEqual([{ value }]);
  });

  it.each(["v1.37.0", "docker:////workload-md-0", "sha256:abc", "a,b", "-x", "a#b", "y", "1.2.3", "1e3", "Running"])(
    "writes %j plain, which yamllint refuses to see quoted",
    (value) => {
      expect(plainAllowed(value)).toBe(true);
      expect(stringifyDocuments([{ value }])).toBe(`value: ${value}\n`);
      expect(parseDocuments(`value: ${value}\n`)).toEqual([{ value }]);
    },
  );

  it("writes a text of several lines, or one that yamlfmt would fold at its width, as a literal block", () => {
    const lines = "* Machine a:\n  * NodeHealthy: Waiting\n* Machine b:\n  * NodeHealthy: Waiting";
    const long = `${"word ".repeat(30)}end`;
    const written = stringifyDocuments([{ status: { message: lines, sentence: long, items: [lines] } }]);

    expect(written).toBe(
      [
        "status:",
        "  items:",
        "  - |-",
        "    * Machine a:",
        "      * NodeHealthy: Waiting",
        "    * Machine b:",
        "      * NodeHealthy: Waiting",
        "  message: |-",
        "    * Machine a:",
        "      * NodeHealthy: Waiting",
        "    * Machine b:",
        "      * NodeHealthy: Waiting",
        "  sentence: |-",
        `    ${long}`,
        "",
      ].join("\n"),
    );
    expect(parseDocuments(written)).toEqual([{ status: { message: lines, sentence: long, items: [lines] } }]);
    expect(parseDocuments(stringifyDocuments([{ value: "ends with one line break\n" }]))).toEqual([
      { value: "ends with one line break\n" },
    ]);
  });

  it("writes a sequence inside a sequence with its first item on the line of the dash, and reads it back", () => {
    // The mounts of a KubeadmConfig (SPEC-0014, fact 12), each a list of its own.
    const mounts = [
      ["/dev/sdb", "/data", "ext4"],
      ["/dev/sdc", "a text\nof two lines"],
      [],
      [{ key: "a", other: "b" }],
    ];
    const written = stringifyDocuments([{ mounts, verbosity: 1 }]);

    expect(written).toBe(
      [
        "mounts:",
        "- - /dev/sdb",
        "  - /data",
        "  - ext4",
        "- - /dev/sdc",
        "  - |-",
        "    a text",
        "    of two lines",
        "- []",
        "- - key: a",
        "    other: b",
        "verbosity: 1",
        "",
      ].join("\n"),
    );
    expect(parseDocuments(written)).toEqual([{ mounts, verbosity: 1 }]);
  });

  it("writes in double quotes a text that a literal block cannot hold", () => {
    for (const value of [
      "space before \nthe break",
      "trailing space ",
      "two\n\n",
      "\u0007bell",
      "\r",
      " leading\nlines",
      // A tab that would start a line of the block, which a reader takes for an indentation.
      "first\n\tsecond",
      "first\n  \tsecond",
      "--- ",
    ]) {
      const written = stringifyDocuments([{ value }]);

      expect(written).toMatch(/^value: "/);
      expect(parseDocuments(written)).toEqual([{ value }]);
    }
  });

  it("writes in a literal block a value that starts as a document marker, which yamlfmt and yamllint both keep", () => {
    // Plain, yamlfmt quotes it; quoted, yamllint finds the quotes redundant.
    for (const value of ["---", "---x", "--- x", "...", "...x"]) {
      expect(plainAllowed(value)).toBe(false);

      const written = stringifyDocuments([{ value }]);

      expect(written).toBe(`value: |-\n  ${value}\n`);
      expect(parseDocuments(written)).toEqual([{ value }]);
    }
  });

  it("orders the objects of a file by the code units of their names, in every locale", () => {
    // The system as one in Czech, where `ch` is a letter of its own, after `h`: an order that follows the
    // locale, as `localeCompare` does, puts `ch-b` last.
    const czech = new Intl.Collator("cs").compare;
    const localeCompare = vi.spyOn(String.prototype, "localeCompare").mockImplementation(function (
      this: unknown,
      that: string,
    ) {
      return czech(String(this), that);
    });
    const machine = (name: string) => fixtureObject("Machine", name);

    try {
      expect(["h-c", "ch-b", "d-a"].sort((a, b) => a.localeCompare(b))).toEqual(["d-a", "h-c", "ch-b"]);

      const files = fixtureFiles([machine("h-c"), machine("ch-b"), machine("d-a")]);

      expect(
        parseDocuments(files.get("machine.yaml") ?? "").map((object) => (object.metadata as { name: string }).name),
      ).toEqual(["ch-b", "d-a", "h-c"]);
    } finally {
      localeCompare.mockRestore();
    }
  });

  it("reads what yamlfmt makes of a long value: folded over lines, with comments and empty lines", () => {
    const formatted = [
      "# a comment",
      "data:",
      "  plain: a long value that goes on",
      "    over the next line",
      '  quoted: "a value with a \\"quote\\" that',
      "    goes on, and \\",
      '    joins"',
      "",
      "  # another comment",
      '  empty: ""',
      "  paragraphs: first",
      "",
      "    second",
      "---",
      "data: {}",
      "",
    ].join("\n");

    expect(parseDocuments(formatted)).toEqual([
      {
        data: {
          plain: "a long value that goes on over the next line",
          quoted: 'a value with a "quote" that goes on, and joins',
          empty: "",
          paragraphs: "first\nsecond",
        },
      },
      { data: {} },
    ]);
  });

  it("refuses a plain value that YAML 1.1 reads as another type, a tab that indents, and a key twice", () => {
    expect(() => parseDocuments("value: yes\n")).toThrow(
      /Line 1: the plain value yes is one that YAML 1.1 does not read/,
    );
    expect(() => parseDocuments("data:\n\tvalue: x\n")).toThrow(/Line 2: a tab indents it/);
    expect(() => parseDocuments("value: a\nvalue: b\n")).toThrow(/Line 2: the key value is there twice/);
    expect(() => parseDocuments("- a\n")).toThrow(/a document is not a mapping/);
  });
});

describe("the states of the fixtures", () => {
  it("each have a name and a namespace of their own, which is the name of their workload cluster", () => {
    expect(new Set(FIXTURE_STATES.map((state) => state.name)).size).toBe(FIXTURE_STATES.length);
    expect(new Set(FIXTURE_STATES.map((state) => state.namespace)).size).toBe(FIXTURE_STATES.length);
    for (const state of FIXTURE_STATES) expect(state.namespace).toMatch(/^freelens-capi-[a-z-]+$/);
  });

  it("hold with no capture the sets written by hand alone, which a capture of every state leaves out", () => {
    expect(HAND_WRITTEN_STATES).toEqual([
      "machine-pool-without-machines",
      "machine-pool-states",
      "machine-states",
      "control-plane-remediating",
      "control-plane-single",
      "control-plane-external-etcd",
      "health-check-states",
      "topology-states",
      "topology-failed",
      "topology-hook-blocked",
      "topology-deferred",
      "topology-pending",
      "topology-shared-class",
      "ip-addresses",
      "bootstrap-content",
    ]);
    expect(FIXTURE_STATES.filter((state) => !state.capture).map((state) => state.name)).toEqual(HAND_WRITTEN_STATES);
    for (const name of HAND_WRITTEN_STATES) {
      expect(statesOf(["all"]).map((state) => state.name)).toContain(name);
      expect(statesOf(["all"], true).map((state) => state.name)).not.toContain(name);
      expect(() => statesOf([name], true)).toThrow(/is not a state of the fixtures that the scripts capture/);
    }
  });

  it("tell a healthy workload cluster from one that is not", () => {
    const healthy = [
      fixtureObject("Cluster", "workload", undefined, {
        status: {
          conditions: [
            { type: "Available", status: "True" },
            { type: "ScalingUp", status: "False" },
          ],
        },
      }),
      fixtureObject("Machine", "workload-a", undefined, {
        status: { nodeRef: { name: "workload-a" }, conditions: [{ type: "Ready", status: "True" }] },
      }),
    ];

    expect(notHealthy(healthy)).toBeUndefined();
    expect(notHealthy(healthy.slice(1))).toBe("the Cluster does not report Available True");

    const scaling = structuredClone(healthy);

    (scaling[0].status?.conditions as { status: string }[])[1].status = "True";
    expect(notHealthy(scaling)).toBe("Cluster workload reports ScalingUp True");

    const withoutNode = structuredClone(healthy);

    delete withoutNode[1].status?.nodeRef;
    expect(notHealthy(withoutNode)).toBe("Machine workload-a has no Node");
  });

  // A workload cluster whose MachineHealthCheck targets two workers, by its selector and the label of its Cluster.
  function checkedWorkers(status: Record<string, unknown> | undefined, healthChecked = [true, true]): KubeObject[] {
    const machine = (name: string, labels: Record<string, string>, checked: boolean) =>
      fixtureObject("Machine", name, undefined, {
        metadata: { name, labels: { "cluster.x-k8s.io/cluster-name": "workload", ...labels } },
        status: {
          nodeRef: { name },
          conditions: [
            { type: "Ready", status: "True" },
            ...(checked ? [{ type: "HealthCheckSucceeded", status: "True" }] : []),
          ],
        },
      });
    const deployment = { "topology.cluster.x-k8s.io/deployment-name": "md-0" };

    return [
      fixtureObject("Cluster", "workload", undefined, {
        status: { conditions: [{ type: "Available", status: "True" }] },
      }),
      fixtureObject("MachineHealthCheck", "workload-md-0", undefined, {
        spec: { clusterName: "workload", selector: { matchLabels: deployment } },
        ...(status ? { status } : {}),
      }),
      machine("workload-md-0-a", deployment, healthChecked[0]),
      machine("workload-md-0-b", deployment, healthChecked[1]),
      // Neither the control plane nor a Machine of another Cluster with the same labels is a target.
      machine("workload-control-plane-a", { "cluster.x-k8s.io/control-plane": "" }, false),
      machine("other-md-0-a", { ...deployment, "cluster.x-k8s.io/cluster-name": "other" }, false),
    ];
  }

  it("waits for every Machine that a MachineHealthCheck targets, found from its selector, to be healthy", () => {
    expect(notHealthy(checkedWorkers({ expectedMachines: 2, currentHealthy: 2 }))).toBeUndefined();
    // A MachineHealthCheck that has not counted the Machines yet, which its status alone would let pass.
    expect(notHealthy(checkedWorkers(undefined))).toBe(
      "MachineHealthCheck workload-md-0 counts no Machines, and targets 2",
    );
    expect(notHealthy(checkedWorkers({ expectedMachines: 0, currentHealthy: 0 }))).toBe(
      "MachineHealthCheck workload-md-0 counts 0 Machines, and targets 2",
    );
    expect(notHealthy(checkedWorkers({ expectedMachines: 2, currentHealthy: 1 }))).toBe(
      "MachineHealthCheck workload-md-0 reports 1 of the 2 Machines it targets healthy",
    );
    expect(notHealthy(checkedWorkers({ expectedMachines: 2, currentHealthy: 2 }, [true, false]))).toBe(
      "Machine workload-md-0-b, which MachineHealthCheck workload-md-0 targets, does not report HealthCheckSucceeded True",
    );
  });

  it("leaves out of the targets a Machine that an annotation pauses or keeps out of remediation", () => {
    // Two more workers of the MachineDeployment, which the controller of the MachineHealthCheck does not check:
    // neither has HealthCheckSucceeded, and neither is counted.
    const skipped = ["cluster.x-k8s.io/paused", "cluster.x-k8s.io/skip-remediation"].map((annotation, index) =>
      fixtureObject("Machine", `workload-md-0-skipped-${index}`, undefined, {
        metadata: {
          name: `workload-md-0-skipped-${index}`,
          labels: { "cluster.x-k8s.io/cluster-name": "workload", "topology.cluster.x-k8s.io/deployment-name": "md-0" },
          annotations: { [annotation]: "" },
        },
        status: {
          nodeRef: { name: `workload-md-0-skipped-${index}` },
          conditions: [{ type: "Ready", status: "True" }],
        },
      }),
    );

    expect(
      healthChecksPending([...checkedWorkers({ expectedMachines: 2, currentHealthy: 2 }), ...skipped]),
    ).toBeUndefined();
  });

  it("finds the targets of a MachineHealthCheck whose selector has expressions", () => {
    const withSelector = (selector: Record<string, unknown>) =>
      checkedWorkers({ expectedMachines: 2, currentHealthy: 2 }).map((object) =>
        object.kind === "MachineHealthCheck" ? { ...object, spec: { clusterName: "workload", selector } } : object,
      );
    const deployment = "topology.cluster.x-k8s.io/deployment-name";

    expect(
      healthChecksPending(withSelector({ matchExpressions: [{ key: deployment, operator: "In", values: ["md-0"] }] })),
    ).toBeUndefined();
    // Only the control plane Machine of the Cluster has no such label.
    expect(
      healthChecksPending(withSelector({ matchExpressions: [{ key: deployment, operator: "DoesNotExist" }] })),
    ).toBe("MachineHealthCheck workload-md-0 counts 2 Machines, and targets 1");
  });

  it("matches labels as a selector of Kubernetes does", () => {
    const labels = { "cluster.x-k8s.io/cluster-name": "workload", tier: "workers" };

    expect(selects({}, labels)).toBe(true);
    expect(selects({ matchLabels: { tier: "workers" } }, labels)).toBe(true);
    expect(selects({ matchLabels: { tier: "control-plane" } }, labels)).toBe(false);
    expect(selects({ matchExpressions: [{ key: "tier", operator: "In", values: ["workers"] }] }, labels)).toBe(true);
    expect(selects({ matchExpressions: [{ key: "tier", operator: "NotIn", values: ["workers"] }] }, labels)).toBe(
      false,
    );
    expect(selects({ matchExpressions: [{ key: "pool", operator: "NotIn", values: ["a"] }] }, labels)).toBe(true);
    expect(selects({ matchExpressions: [{ key: "tier", operator: "Exists" }] }, labels)).toBe(true);
    expect(selects({ matchExpressions: [{ key: "constructor", operator: "Exists" }] }, labels)).toBe(false);
    expect(selects({ matchExpressions: [{ key: "tier", operator: "DoesNotExist" }] }, labels)).toBe(false);
    expect(selects({ matchExpressions: [{ key: "tier", operator: "Gt", values: ["1"] }] }, labels)).toBe(false);
  });

  it("writes the objects of no-status as a user writes them, its claim naming its Cluster in spec.clusterName (SPEC-0005, P21)", () => {
    const objects = objectsWithoutStatus("workload", "workload-namespace", {
      kubernetes: "v1.37.0",
      clusterApi: "v1.14.4",
    }) as KubeObject[];

    expect(objects.filter((object) => object.kind === "Cluster").map((cluster) => cluster.metadata.name)).toEqual([
      "workload",
    ]);
    expect(objects.filter((object) => object.kind === "IPAddressClaim").map((claim) => claim.spec)).toEqual([
      {
        clusterName: "workload",
        poolRef: { apiGroup: "ipam.test-environment.freelens.app", kind: "AddressPool", name: "workload" },
      },
    ]);
  });

  it.each(["healthy", "paused"])(
    "finds in the set of %s every Machine that a MachineHealthCheck targets healthy",
    (name) => {
      const objects = readFixtureSet(join(root, FIXTURES_FOLDER, name));

      expect(objects.filter((object) => object.kind === "MachineHealthCheck").length).toBeGreaterThan(0);
      expect(healthChecksPending(objects)).toBeUndefined();
      if (name === "healthy") expect(notHealthy(objects)).toBeUndefined();
    },
  );

  it("leave no state pending whose set is in the repository, and take rollout-states as every set once its files are there", () => {
    const state = "rollout-states";

    // The pull request that brings the files of a set takes it out of the list, which this case holds to: the one of
    // rollout-states took it out (SPEC-0009, P14, "Notes and deviations").
    for (const name of PENDING_SETS) {
      expect(existsSync(join(root, FIXTURES_FOLDER, name)), name).toBe(false);
      expect(SET_STATES.map((each) => each.name)).not.toContain(name);
    }
    expect(PENDING_SETS).not.toContain(state);
    expect(existsSync(join(root, FIXTURES_FOLDER, state, "README.md"))).toBe(true);
    expect(SET_STATES.map((each) => each.name)).toContain(state);
    expect(statesOf(["all"]).map((each) => each.name)).toContain(state);
    expect(statesOf(["all"], true).map((each) => each.name)).toContain(state);
    for (const command of ["fixtures-up", "fixtures-check", "capture"]) {
      expect(
        parseCommand([command, state]).states.map((each) => each.namespace),
        command,
      ).toEqual(["freelens-capi-rollout-states"]);
    }
    // `down` deletes the containers of its workload cluster, as of every capture.
    expect(DOWN_WORKLOADS.map((workload) => workload.name)).toContain("freelens-capi-rollout-states");
  });

  it("refuse a state whose set is not in the repository yet, saying how to capture it, and leave it to the capture alone", () => {
    // PENDING_SETS is empty since rollout-states left it, so the case gives statesOf a list of its own, as PENDING_SETS
    // holds the next set whose capture comes before its files.
    const pending = ["rollout-states"];
    const refusal =
      "rollout-states has no set in the repository yet: pnpm e2e:fixtures:capture rollout-states captures it";

    expect(() => statesOf(pending, false, pending)).toThrow(refusal);
    expect(statesOf(["all"], false, pending).map((each) => each.name)).not.toContain("rollout-states");
    expect(statesOf(["all"], false, pending)).toHaveLength(SET_STATES.length - 1);
    expect(statesOf(["all"], true, pending).map((each) => each.name)).toContain("rollout-states");
    expect(statesOf(pending, true, pending).map((each) => each.namespace)).toEqual(["freelens-capi-rollout-states"]);
    // With the list of the scripts, which no longer holds it, every command takes it.
    expect(statesOf(pending).map((each) => each.namespace)).toEqual(["freelens-capi-rollout-states"]);
  });
});

// The instants of the readings of rollout-states that the cases make: the creation of the objects of the Cluster,
// `spec.rollout.after`, and the creation of the new MachineSet of the MachineDeployment under OnDelete.
const CREATED = "2020-01-01T00:00:00Z";
const AFTER = "2020-01-01T01:00:00Z";
const CREATED_AFTER = "2020-01-01T01:00:01Z";

// A condition of a reading of rollout-states.
function rolloutCondition(type: string, status: string, message?: string) {
  return { type, status, ...(message === undefined ? {} : { message }) };
}

// The objects of the Cluster `workload` of rollout-states as the capture reads them, made in the test after the lines of
// the controllers that its checks follow: at rest, once every condition is at its normal value, or holding the state
// (core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:141-158, 207-211;
// core/reconcilers/machinedeployment/mdutil/util.go:665-695;
// core/reconcilers/machine/machine_controller_status.go:699-713;
// core/reconcilers/machinedeployment/machinedeployment_status.go:190-242).
function rolloutStatesReading(held: boolean): KubeObject[] {
  const { onDelete, paused, percentages } = rolloutStatesDeployments("workload");
  const atRest = {
    deployment: [rolloutCondition("Available", "True"), rolloutCondition("RollingOut", "False")],
    set: [rolloutCondition("ScalingUp", "False")],
    machine: [rolloutCondition("Ready", "True"), rolloutCondition("UpToDate", "True")],
  };
  const rollingOut = (count: number) =>
    rolloutCondition("RollingOut", "True", `Rolling out ${count} not up-to-date replicas\n${ROLLOUT_AFTER_EXPIRED}`);
  const expired = [rolloutCondition("Ready", "True"), rolloutCondition("UpToDate", "False", ROLLOUT_AFTER_EXPIRED)];
  const deployment = (
    name: string,
    spec: Record<string, unknown>,
    revision: string,
    conditions: Record<string, unknown>[],
  ) =>
    fixtureObject("MachineDeployment", name, "Cluster/workload", {
      metadata: { name, annotations: { [REVISION]: revision } },
      spec,
      status: { conditions },
    });
  const set = (name: string, owner: string, created: string, replicas: number, annotations: Record<string, string>) =>
    fixtureObject("MachineSet", name, `MachineDeployment/${owner}`, {
      metadata: { name, creationTimestamp: created, annotations },
      spec: { replicas },
      status: { conditions: atRest.set },
    });
  const machine = (name: string, owner: string, deploymentName: string, conditions: Record<string, unknown>[]) =>
    fixtureObject("Machine", name, `MachineSet/${owner}`, {
      metadata: { name, labels: { "cluster.x-k8s.io/deployment-name": deploymentName } },
      status: { nodeRef: { name }, conditions },
    });
  const rollout = held ? { after: AFTER } : {};

  return [
    fixtureObject("Cluster", "workload", undefined, {
      status: { conditions: [rolloutCondition("Available", "True")] },
    }),
    deployment(
      onDelete,
      { replicas: 2, rollout: { ...rollout, strategy: { type: "OnDelete" } } },
      held ? "2" : "1",
      held ? [rolloutCondition("Available", "True"), rollingOut(2)] : atRest.deployment,
    ),
    set(`${onDelete}-old`, onDelete, CREATED, 2, {
      [REVISION]: "1",
      [DISABLE_MACHINE_CREATE]: held ? "true" : "false",
    }),
    ...(held ? [set(`${onDelete}-new`, onDelete, CREATED_AFTER, 0, { [REVISION]: "2" })] : []),
    ...["a", "b"].map((suffix) =>
      machine(`${onDelete}-old-${suffix}`, `${onDelete}-old`, onDelete, held ? expired : atRest.machine),
    ),
    deployment(
      paused,
      held ? { replicas: 1, paused: true, rollout: { after: AFTER } } : { replicas: 1 },
      held ? "" : "1",
      held ? [rolloutCondition("Available", "True"), rollingOut(1)] : atRest.deployment,
    ),
    set(`${paused}-set`, paused, CREATED, 1, { [REVISION]: "1" }),
    machine(`${paused}-set-a`, `${paused}-set`, paused, held ? expired : atRest.machine),
    deployment(percentages, { replicas: 2 }, "1", atRest.deployment),
    set(`${percentages}-set`, percentages, CREATED, 2, { [REVISION]: "1" }),
    ...["a", "b"].map((suffix) =>
      machine(`${percentages}-set-${suffix}`, `${percentages}-set`, percentages, atRest.machine),
    ),
  ];
}

// A reading of rollout-states changed by `change`, which finds an object by its name.
function changedReading(change: (named: (name: string) => KubeObject) => void): KubeObject[] {
  const objects = rolloutStatesReading(true);

  change((name) => objects.find((object) => object.metadata.name === name) as KubeObject);
  return objects;
}

// The real project for a capture of rollout-states, which answers the readings of the namespace in the order given,
// the last one again once they run out, a reading that is an Error failing with it, and records every other request
// and every line of the log.
function rolloutProject(readings: (KubeObject[] | Error)[]): {
  project: RealProject;
  requests: string[][];
  logged: string[];
} {
  const requests: string[][] = [];
  const logged: string[] = [];
  const project: RealProject = {
    kubectl: (args) => {
      if (args[0] === "get" && args[1] === FIXTURE_RESOURCES.join(",")) {
        const items = readings.length > 1 ? readings.shift() : readings[0];

        requests.push(["read"]);
        if (items instanceof Error) throw items;
        return JSON.stringify({ items });
      }
      requests.push(args);
      return "";
    },
    apply: (manifest) => {
      const parsed = JSON.parse(manifest);

      requests.push(["apply", ...(parsed.items ?? [parsed]).map((item: KubeObject) => item.kind)]);
    },
    clusterctl: (args) => {
      requests.push(["clusterctl", ...args]);
      return "";
    },
    generate: () => "",
    kindnet: (namespace) => JSON.stringify({ kind: "ClusterResourceSet", metadata: { namespace } }),
    resources: FIXTURE_RESOURCES,
    log: (line) => logged.push(line),
    // At once, but through the loop of events, so that a capture that waits for good meets the timeout of its case.
    pause: () => new Promise((resolve) => setImmediate(resolve)),
    kubernetesVersion: "v1.37.0",
    upgradeFromKubernetesVersion: "v1.36.4",
    clusterApiVersion: "v1.14.4",
  };

  return { project, requests, logged };
}

describe("the state rollout-states (SPEC-0009, P14)", () => {
  const state = FIXTURE_STATES.find((each) => each.name === "rollout-states");
  const { onDelete, paused, percentages } = rolloutStatesDeployments("workload");

  it("leaves the objects of without-topology as they were, key for key and in their order", () => {
    // What clusterWithoutTopology wrote before the set of P14 shared its functions, taken from its output at the commit
    // before them: JSON compares the order of the keys too, which `toEqual` does not.
    const kubelet = [{ name: "eviction-hard", value: "nodefs.available<0%,nodefs.inodesFree<0%,imagefs.available<0%" }];
    const metadata = (name: string) => ({ name, namespace: "workload" });
    const machineTemplate = (name: string) => ({
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      kind: "DevMachineTemplate",
      metadata: metadata(name),
      spec: { template: { spec: { backend: { docker: {} } } } },
    });
    const before = [
      {
        apiVersion: "cluster.x-k8s.io/v1beta2",
        kind: "Cluster",
        metadata: { name: "workload", namespace: "workload", labels: { cni: "kindnet" } },
        spec: {
          clusterNetwork: {
            pods: { cidrBlocks: ["192.168.0.0/16"] },
            services: { cidrBlocks: ["10.128.0.0/12"] },
            serviceDomain: "cluster.local",
          },
          infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevCluster", name: "workload" },
          controlPlaneRef: {
            apiGroup: "controlplane.cluster.x-k8s.io",
            kind: "KubeadmControlPlane",
            name: "workload-control-plane",
          },
        },
      },
      {
        apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
        kind: "DevCluster",
        metadata: metadata("workload"),
        spec: { backend: { docker: {} } },
      },
      machineTemplate("workload-control-plane"),
      {
        apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
        kind: "KubeadmControlPlane",
        metadata: metadata("workload-control-plane"),
        spec: {
          replicas: 1,
          version: "v1.37.0",
          machineTemplate: {
            spec: {
              infrastructureRef: {
                apiGroup: "infrastructure.cluster.x-k8s.io",
                kind: "DevMachineTemplate",
                name: "workload-control-plane",
              },
            },
          },
          kubeadmConfigSpec: {
            initConfiguration: { nodeRegistration: { kubeletExtraArgs: kubelet } },
            joinConfiguration: { nodeRegistration: { kubeletExtraArgs: kubelet } },
          },
        },
      },
      machineTemplate("workload-md-0"),
      {
        apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
        kind: "KubeadmConfigTemplate",
        metadata: metadata("workload-md-0"),
        spec: { template: { spec: { joinConfiguration: { nodeRegistration: { kubeletExtraArgs: kubelet } } } } },
      },
      {
        apiVersion: "cluster.x-k8s.io/v1beta2",
        kind: "MachineDeployment",
        metadata: metadata("workload-md-0"),
        spec: {
          clusterName: "workload",
          replicas: 2,
          selector: { matchLabels: { "cluster.x-k8s.io/deployment-name": "workload-md-0" } },
          template: {
            metadata: { labels: { "cluster.x-k8s.io/deployment-name": "workload-md-0" } },
            spec: {
              clusterName: "workload",
              version: "v1.37.0",
              bootstrap: {
                configRef: {
                  apiGroup: "bootstrap.cluster.x-k8s.io",
                  kind: "KubeadmConfigTemplate",
                  name: "workload-md-0",
                },
              },
              infrastructureRef: {
                apiGroup: "infrastructure.cluster.x-k8s.io",
                kind: "DevMachineTemplate",
                name: "workload-md-0",
              },
            },
          },
        },
      },
    ];

    expect(JSON.stringify(clusterWithoutTopology("workload", "workload", "v1.37.0"), null, 2)).toBe(
      JSON.stringify(before, null, 2),
    );
  });

  it("writes the Cluster of without-topology, with three MachineDeployments and their templates in the place of its one", () => {
    const objects = clusterWithRolloutStates("workload", "workload", "v1.37.0") as KubeObject[];
    const without = clusterWithoutTopology("workload", "workload", "v1.37.0") as KubeObject[];
    const named = (kind: string, name: string) =>
      objects.find((object) => object.kind === kind && object.metadata.name === name) as KubeObject;

    // The Cluster, its DevCluster, and its control plane, as without-topology writes them, which the case before holds.
    expect(objects.slice(0, 4)).toEqual(without.slice(0, 4));
    expect(objects.slice(0, 4).map((object) => object.kind)).toEqual([
      "Cluster",
      "DevCluster",
      "DevMachineTemplate",
      "KubeadmControlPlane",
    ]);
    expect(
      objects.filter((object) => object.kind === "MachineDeployment").map((object) => object.metadata.name),
    ).toEqual([onDelete, paused, percentages]);
    for (const name of [onDelete, paused, percentages]) {
      const deployment = named("MachineDeployment", name);

      expect(named("DevMachineTemplate", name).spec).toEqual({ template: { spec: { backend: { docker: {} } } } });
      expect(named("KubeadmConfigTemplate", name)).toBeDefined();
      expect(deployment.spec).toMatchObject({
        clusterName: "workload",
        selector: { matchLabels: { "cluster.x-k8s.io/deployment-name": name } },
        template: {
          metadata: { labels: { "cluster.x-k8s.io/deployment-name": name } },
          spec: {
            clusterName: "workload",
            version: "v1.37.0",
            bootstrap: { configRef: { kind: "KubeadmConfigTemplate", name } },
            infrastructureRef: { kind: "DevMachineTemplate", name },
          },
        },
      });
    }
    expect(objects).toHaveLength(13);
    expect(named("MachineDeployment", onDelete).spec).toMatchObject({
      replicas: 2,
      rollout: { strategy: { type: "OnDelete" } },
    });
    // Created without the pause, so that it has its MachineSet before the capture pauses it.
    expect(named("MachineDeployment", paused).spec).toMatchObject({ replicas: 1 });
    expect(named("MachineDeployment", paused).spec).not.toHaveProperty("paused");
    expect(named("MachineDeployment", paused).spec).not.toHaveProperty("rollout");
    expect(named("MachineDeployment", percentages).metadata.annotations).toEqual({
      [AUTOSCALER_MIN_SIZE]: "1",
      [AUTOSCALER_MAX_SIZE]: "5",
    });
    expect(named("MachineDeployment", percentages).spec).toMatchObject({
      replicas: 2,
      rollout: { strategy: { type: "RollingUpdate", rollingUpdate: { maxSurge: "25%", maxUnavailable: "25%" } } },
      remediation: { maxInFlight: "20%" },
    });
    expect(objects.every((object) => object.metadata.namespace === "workload")).toBe(true);
  });

  it("asks for a rollout at an instant only when every MachineSet precedes it, and with spec.paused as the step wants it", () => {
    const atRest = rolloutStatesReading(false);

    expect(rolloutAfterRefusal(atRest, onDelete, AFTER, false)).toBeUndefined();
    // A MachineSet created at the instant is taken for one created after it, and so for the new one.
    expect(rolloutAfterRefusal(atRest, onDelete, CREATED, false)).toBe(
      `MachineSet ${onDelete}-old was not created before ${CREATED}`,
    );
    expect(rolloutAfterRefusal(atRest, paused, AFTER, true)).toBe(
      `MachineDeployment ${paused} does not hold spec.paused true`,
    );
    const pausedAtRest = structuredClone(atRest);

    (pausedAtRest.find((object) => object.metadata.name === paused)?.spec as Record<string, unknown>).paused = true;
    expect(rolloutAfterRefusal(pausedAtRest, paused, AFTER, true)).toBeUndefined();
    // clusterctl refuses to restart a paused MachineDeployment.
    expect(rolloutAfterRefusal(pausedAtRest, paused, AFTER, false)).toBe(
      `MachineDeployment ${paused} holds spec.paused true`,
    );
    expect(rolloutAfterRefusal(atRest, "other", AFTER, false)).toBe("there is no MachineDeployment other");
    expect(
      rolloutAfterRefusal(
        atRest.filter((object) => object.kind !== "MachineSet"),
        onDelete,
        AFTER,
        false,
      ),
    ).toBe(`MachineDeployment ${onDelete} has no MachineSet`);
  });

  it("waits until each MachineDeployment holds its state, the line of the passed spec.rollout.after in its Machines and in RollingOut", () => {
    expect(rolloutStatesPending(rolloutStatesReading(true), "workload")).toBeUndefined();
    expect(rolloutStatesPending(rolloutStatesReading(false), "workload")).toBe(
      `MachineDeployment ${onDelete} has no spec.rollout.after`,
    );

    const cases: [(named: (name: string) => KubeObject) => void, string][] = [
      [
        (named) => delete named(`${onDelete}-old`).metadata.annotations?.[DISABLE_MACHINE_CREATE],
        `MachineSet ${onDelete}-old does not carry ${DISABLE_MACHINE_CREATE} true`,
      ],
      [
        (named) => {
          named(`${onDelete}-new`).metadata.creationTimestamp = CREATED;
        },
        `MachineDeployment ${onDelete} has 2 MachineSets created before spec.rollout.after and 0 after it, not one of each`,
      ],
      [
        (named) => {
          (named(`${onDelete}-new`).spec as Record<string, unknown>).replicas = 1;
        },
        `MachineSet ${onDelete}-new does not ask for 0 Machines`,
      ],
      [
        (named) => {
          (named(onDelete).metadata.annotations as Record<string, string>)[REVISION] = "1";
        },
        `MachineDeployment ${onDelete} does not carry the revision of MachineSet ${onDelete}-new`,
      ],
      [
        (named) => {
          (named(`${onDelete}-old-b`).metadata.ownerReferences ?? [])[0].name = `${onDelete}-new`;
        },
        `the Machines of MachineDeployment ${onDelete} are not its 2 replicas, all of MachineSet ${onDelete}-old`,
      ],
      [
        (named) => {
          named(`${onDelete}-old-a`).status = { nodeRef: {}, conditions: [rolloutCondition("UpToDate", "True")] };
        },
        `Machine ${onDelete}-old-a does not report UpToDate False with the line ${ROLLOUT_AFTER_EXPIRED}`,
      ],
      [
        (named) => {
          named(onDelete).status = {
            conditions: [rolloutCondition("RollingOut", "True", "Rolling out 2 not up-to-date replicas")],
          };
        },
        `MachineDeployment ${onDelete} does not report RollingOut True with the line ${ROLLOUT_AFTER_EXPIRED}`,
      ],
      [
        (named) => delete (named(paused).spec as Record<string, unknown>).paused,
        `MachineDeployment ${paused} does not hold spec.paused true`,
      ],
      [
        (named) => {
          named(`${paused}-set`).metadata.creationTimestamp = AFTER;
        },
        `MachineDeployment ${paused} does not have one MachineSet, created before spec.rollout.after`,
      ],
      [
        (named) => {
          named(paused).status = { conditions: [rolloutCondition("RollingOut", "False")] };
        },
        `MachineDeployment ${paused} does not report RollingOut True with the line ${ROLLOUT_AFTER_EXPIRED}`,
      ],
      [
        (named) => {
          named(`${percentages}-set-b`).status = { nodeRef: {}, conditions: [rolloutCondition("Ready", "False")] };
        },
        `Machine ${percentages}-set-b reports Ready False`,
      ],
      [(named) => delete named(`${percentages}-set-a`).status?.nodeRef, `Machine ${percentages}-set-a has no Node`],
    ];

    for (const [change, missing] of cases)
      expect(rolloutStatesPending(changedReading(change), "workload")).toBe(missing);
  });

  it("stops the capture when a state can no longer be reached", () => {
    const second = (owner: string) =>
      fixtureObject("MachineSet", `${owner}-second`, `MachineDeployment/${owner}`, {
        metadata: { name: `${owner}-second`, creationTimestamp: CREATED_AFTER },
        spec: { replicas: 0 },
      });

    expect(rolloutStatesMissed(rolloutStatesReading(true), "workload")).toBeUndefined();
    expect(rolloutStatesMissed(rolloutStatesReading(false), "workload")).toBeUndefined();
    expect(rolloutStatesMissed([...rolloutStatesReading(true), second(paused)], "workload")).toBe(
      `the pause did not hold the rollout: MachineDeployment ${paused} has 2 MachineSets`,
    );
    expect(rolloutStatesMissed([...rolloutStatesReading(true), second(percentages)], "workload")).toBe(
      `MachineDeployment ${percentages} rolls out, with 2 MachineSets`,
    );
    expect(
      rolloutStatesMissed(
        changedReading((named) => {
          (named(`${onDelete}-new`).spec as Record<string, unknown>).replicas = 1;
        }),
        "workload",
      ),
    ).toBe(`MachineSet ${onDelete}-new, the new MachineSet under OnDelete, asks for Machines`);
    expect(
      rolloutStatesMissed(
        changedReading((named) => {
          named(`${onDelete}-old-a`).metadata.deletionTimestamp = AFTER;
        }),
        "workload",
      ),
    ).toBe(`Machine ${onDelete}-old-a is deleting`);
  });

  it("records the revision of the paused MachineDeployment, empty or not", () => {
    expect(pausedRevisionRecord(rolloutStatesReading(true), paused)).toBe(
      `MachineDeployment ${paused} carries ${REVISION} "": empty, the inference of fact 5 of SPEC-0009 holds`,
    );
    expect(pausedRevisionRecord(rolloutStatesReading(false), paused)).toBe(
      `MachineDeployment ${paused} carries ${REVISION} "1": not empty, the inference of fact 5 of SPEC-0009 is refuted`,
    );
    expect(
      pausedRevisionRecord(
        changedReading((named) => delete named(paused).metadata.annotations?.[REVISION]),
        paused,
      ),
    ).toBe(`MachineDeployment ${paused} carries no annotation ${REVISION}`);
  });

  it("holds its state on the files of the set as the capture wrote them, with the revision that its log printed", () => {
    // The creations of the files are those of the real project, before the apply moves them (SPEC-0009, "Notes and
    // deviations"), so the rule of the capture reads them as the capture did.
    const objects = readFixtureSet(join(root, FIXTURES_FOLDER, "rollout-states"));
    const captured = rolloutStatesDeployments("freelens-capi-rollout-states");

    expect(rolloutStatesPending(objects, "freelens-capi-rollout-states")).toBeUndefined();
    expect(rolloutStatesMissed(objects, "freelens-capi-rollout-states")).toBeUndefined();
    expect(pausedRevisionRecord(objects, captured.paused)).toBe(
      `MachineDeployment freelens-capi-rollout-states-paused carries ${REVISION} "": empty, the inference of fact 5 of SPEC-0009 holds`,
    );
  });

  it("brings the real project into the state in the order that the controllers allow, and captures it once it holds", async () => {
    const atRest = rolloutStatesReading(false);
    const afterPause = structuredClone(atRest);

    (afterPause.find((object) => object.metadata.name === paused)?.spec as Record<string, unknown>).paused = true;

    const held = rolloutStatesReading(true);
    const { project, requests, logged } = rolloutProject([atRest, afterPause, held, held]);
    const captured = await state?.capture?.(project, "workload");
    const order = requests.map((request) => request.join(" "));

    expect(captured?.objects).toEqual(held);
    expect(order).toEqual([
      "create namespace workload",
      "apply ClusterResourceSet",
      `apply ${(clusterWithRolloutStates("workload", "workload", "v1.37.0") as KubeObject[]).map((object) => object.kind).join(" ")}`,
      "read",
      `clusterctl alpha rollout restart machinedeployment/${onDelete} --namespace workload`,
      `patch machinedeployments.v1beta2.cluster.x-k8s.io ${paused} --namespace workload --type merge --patch {"spec":{"paused":true}}`,
      "read",
      expect.stringMatching(
        new RegExp(
          `^patch machinedeployments\\.v1beta2\\.cluster\\.x-k8s\\.io ${paused} --namespace workload --type merge --patch \\{"spec":\\{"rollout":\\{"after":"\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\dZ"\\}\\}\\}$`,
        ),
      ),
      "read",
      "read",
    ]);
    expect(logged).toContain(`workload: ${pausedRevisionRecord(held, paused)}`);

    // The instant waits for the pause: a MachineDeployment read without it is not given the instant.
    const unpaused = rolloutProject([atRest, atRest]);

    await expect(state?.capture?.(unpaused.project, "workload")).rejects.toThrow(
      `workload: the rollout of ${paused} cannot be asked yet: MachineDeployment ${paused} does not hold spec.paused true`,
    );
    expect(unpaused.requests.filter((request) => request[0] === "patch")).toHaveLength(1);
  });

  it("records RollingOut of the paused MachineDeployment and UpToDate of its Machines, with their reasons and messages", () => {
    expect(pausedConditionsRecord(rolloutStatesReading(true), paused)).toBe(
      `MachineDeployment ${paused} reports RollingOut True "Rolling out 1 not up-to-date replicas\\n${ROLLOUT_AFTER_EXPIRED}"; Machine ${paused}-set-a reports UpToDate False "${ROLLOUT_AFTER_EXPIRED}"`,
    );
    expect(pausedConditionsRecord(rolloutStatesReading(false), paused)).toBe(
      `MachineDeployment ${paused} reports RollingOut False; Machine ${paused}-set-a reports UpToDate True`,
    );
    expect(
      pausedConditionsRecord(
        changedReading((named) => {
          named(paused).status = { conditions: [{ type: "RollingOut", status: "False", reason: "NotRollingOut" }] };
          named(`${paused}-set-a`).status = { nodeRef: {} };
        }),
        paused,
      ),
    ).toBe(
      `MachineDeployment ${paused} reports RollingOut False NotRollingOut; Machine ${paused}-set-a has no condition UpToDate`,
    );
    expect(
      pausedConditionsRecord(
        rolloutStatesReading(true).filter((object) => object.kind !== "Machine"),
        paused,
      ),
    ).toBe(
      `MachineDeployment ${paused} reports RollingOut True "Rolling out 1 not up-to-date replicas\\n${ROLLOUT_AFTER_EXPIRED}"; MachineDeployment ${paused} has no Machine`,
    );
    expect(pausedConditionsRecord(rolloutStatesReading(true), "other")).toBe("there is no MachineDeployment other");
  });

  // A reading in which the pause did not hold the rollout: the paused MachineDeployment carries the revision of a second
  // MachineSet, which `missed` stops the capture on.
  function missedReading(): KubeObject[] {
    return [
      ...changedReading((named) => {
        (named(paused).metadata.annotations as Record<string, string>)[REVISION] = "2";
      }),
      fixtureObject("MachineSet", `${paused}-second`, `MachineDeployment/${paused}`, {
        metadata: { name: `${paused}-second`, creationTimestamp: CREATED_AFTER, annotations: { [REVISION]: "2" } },
        spec: { replicas: 0 },
      }),
    ];
  }

  function pausedReading(): KubeObject[] {
    const objects = rolloutStatesReading(false);

    (objects.find((object) => object.metadata.name === paused)?.spec as Record<string, unknown>).paused = true;
    return objects;
  }

  const missedFailure = `workload: the state can no longer be reached: the pause did not hold the rollout: MachineDeployment ${paused} has 2 MachineSets`;

  it("writes the record of P14 also when the capture stops, from a reading made before the workload cluster goes", async () => {
    const { project, requests, logged } = rolloutProject([
      rolloutStatesReading(false),
      pausedReading(),
      missedReading(),
      missedReading(),
    ]);

    await expect(state?.capture?.(project, "workload")).rejects.toThrow(missedFailure);
    // The reading of the wait, then the one of the record.
    expect(requests.slice(-3).map((request) => request[0])).toEqual(["patch", "read", "read"]);
    expect(logged.slice(-2)).toEqual([
      `workload: after the failure, MachineDeployment ${paused} carries ${REVISION} "2": not empty, the inference of fact 5 of SPEC-0009 is refuted`,
      `workload: after the failure, MachineDeployment ${paused} reports RollingOut True "Rolling out 1 not up-to-date replicas\\n${ROLLOUT_AFTER_EXPIRED}"; Machine ${paused}-set-a reports UpToDate False "${ROLLOUT_AFTER_EXPIRED}"`,
    ]);
  });

  it("reads the namespace again after a reading that fails, three readings at most, and keeps the failure of the capture", async () => {
    const held = rolloutStatesReading(true);
    const once = rolloutProject([rolloutStatesReading(false), new Error("connection refused"), pausedReading(), held]);

    expect((await state?.capture?.(once.project, "workload"))?.objects).toEqual(held);
    expect(once.logged).toContain("workload: the objects could not be read, and are read again: connection refused");

    // Three readings that fail after the pause end the capture before the instant is written.
    const thrice = rolloutProject([rolloutStatesReading(false), new Error("connection refused")]);

    await expect(state?.capture?.(thrice.project, "workload")).rejects.toThrow("connection refused");
    expect(thrice.requests.filter((request) => request[0] === "read")).toHaveLength(4);
    expect(thrice.requests.filter((request) => request[0] === "patch")).toHaveLength(1);

    // A record that cannot be read is said, and the capture fails with what stopped it.
    const unread = rolloutProject([
      rolloutStatesReading(false),
      pausedReading(),
      missedReading(),
      new Error("connection refused"),
    ]);

    await expect(state?.capture?.(unread.project, "workload")).rejects.toThrow(missedFailure);
    expect(unread.requests.slice(-4).map((request) => request[0])).toEqual(["read", "read", "read", "read"]);
    expect(unread.logged.at(-1)).toBe(
      `workload: after the failure, the objects could not be read for the record of ${paused}: connection refused`,
    );
  });
});

describe("the objects that a session applies to a namespace of its own", () => {
  it("go to a namespace of the scripts that is no namespace of a state of the fixtures, whose objects they would replace, nor that of the restricted identity", () => {
    expect(ownNamespaceProblem("freelens-capi-tree-large")).toBeUndefined();
    for (const state of SET_STATES) {
      expect(ownNamespaceProblem(state.namespace)).toBe(
        `${state.namespace} is the namespace of the fixtures of ${state.name}`,
      );
    }
    expect(ownNamespaceProblem(IDENTITY_NAMESPACE)).toBe(
      "freelens-capi-restricted is the namespace of the second identity of the restricted session",
    );
    for (const namespace of ["default", "kube-system", "freelens-capi-", "freelens-capi-Large", "freelens-capi-x-"]) {
      expect(ownNamespaceProblem(namespace), namespace).toBe(
        `${namespace} is not a namespace of the scripts, freelens-capi- and a name`,
      );
    }
    expect(ownNamespaceProblem(`freelens-capi-${"x".repeat(49)}`)).toBeUndefined();
    expect(ownNamespaceProblem(`freelens-capi-${"x".repeat(50)}`)).toMatch(/is not a namespace of the scripts/);
  });

  it("are refused, before any request, in the namespace of a state, outside the namespaces of the scripts, or in another namespace than theirs", () => {
    const requests: string[][] = [];
    // A session whose kubectl records what it is asked, and answers nothing.
    const session = {
      kubectl: (args: string[]) => {
        requests.push(args);
        return "";
      },
    } as unknown as DefinitionsSession;
    const elsewhere = {
      apiVersion: "v1",
      kind: "ConfigMap",
      metadata: { name: "x", namespace: "freelens-capi-other" },
    };

    expect(() => applyObjects(session, "freelens-capi-healthy", [])).toThrow(
      "freelens-capi-healthy is the namespace of the fixtures of healthy: the objects of a session go to a namespace of their own",
    );
    expect(() => removeObjects(session, "default")).toThrow(/^default is not a namespace of the scripts/);
    expect(() => removeObjects(session, IDENTITY_NAMESPACE)).toThrow(
      "freelens-capi-restricted is the namespace of the second identity of the restricted session: the objects of a session go to a namespace of their own",
    );
    expect(() => applyObjects(session, "freelens-capi-tree-large", [elsewhere])).toThrow(
      "/ConfigMap/freelens-capi-other/x is not in freelens-capi-tree-large, the namespace of a session",
    );
    expect(requests).toEqual([]);
  });

  it("are applied once what the namespace held is removed, the finalizers of its objects first, then the namespace, which the apply creates again", () => {
    const namespace = "freelens-capi-tree-large";
    // The cluster of the definitions serves the kinds of Kamaji, which its reads name (SPEC-0028, P6).
    const resources = fixtureResourcesOn("definitions").join(",");
    const held = {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Machine",
      metadata: { name: "m", namespace, finalizers: ["machine.cluster.x-k8s.io"] },
    };
    const free = { apiVersion: "v1", kind: "ConfigMap", metadata: { name: "c", namespace } };
    const requests: string[][] = [];
    const inputs: (string | undefined)[] = [];
    const timeouts: (number | undefined)[] = [];
    // A session whose kubectl records what it is asked, with the input and the limit of each run, and answers as a
    // namespace that holds one object with a finalizer, and one without, until the apply creates it again, empty.
    const session = {
      kubectl: (args: string[], options?: { input?: string; timeout?: number }) => {
        requests.push(args);
        inputs.push(options?.input);
        timeouts.push(options?.timeout);
        if (args[0] === "get" && args[1] === "namespace") return `namespace/${namespace}\n`;
        if (args[0] === "get" && args[1] === resources) {
          const created = requests.some((request) => request[0] === "create" && request[1] === "namespace");

          return JSON.stringify({ items: created ? [] : [held, free] });
        }
        return "";
      },
    } as unknown as DefinitionsSession;

    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

    try {
      applyObjects(session, namespace, []);
    } finally {
      log.mockRestore();
    }
    expect(requests.map((args) => args.slice(0, 3).join(" "))).toEqual([
      `get namespace ${namespace}`,
      `get ${resources} --namespace`,
      "patch --filename -",
      `delete namespace ${namespace}`,
      `create namespace ${namespace}`,
      `get ${resources} --namespace`,
    ]);
    // The finalizers go in one run, which patches each object of its list that holds one, by its kind, its name and
    // its namespace alone.
    const patch = requests.findIndex((args) => args[0] === "patch");

    expect(requests[patch]).toEqual([
      ...["patch", "--filename", "-", "--type", "merge"],
      ...["--patch", JSON.stringify({ metadata: { finalizers: null } })],
    ]);
    expect(JSON.parse(inputs[patch] ?? "")).toEqual({
      apiVersion: "v1",
      kind: "List",
      items: [{ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Machine", metadata: { name: "m", namespace } }],
    });
    // Its limit, 15 minutes, about twice what the 3,200 objects of the large management cluster took a run each.
    expect(timeouts[patch]).toBe(15 * 60_000);
  });
});

describe("the ExtensionConfigs of the fixtures (SPEC-0015, P15)", () => {
  const setsFolder = join(root, FIXTURES_FOLDER);
  const LAST_APPLIED = "kubectl.kubernetes.io/last-applied-configuration";
  const objects = readExtensionConfigs(setsFolder);
  const names = objects.map((object) => object.metadata.name);
  const named = (name: string) =>
    structuredClone(objects.find((object) => object.metadata.name === name) as KubeObject);
  // Ten minutes after the capture.
  const RUN_AT = "2026-01-01T00:10:00Z";
  // The text that `kubectl` writes in the annotation of an object: its manifest with no status and that annotation empty,
  // the keys of every object in the order of their names, one line, and the end of the line.
  const sorted = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(sorted)
      : value !== null && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value)
              .sort(([left], [right]) => (left < right ? -1 : 1))
              .map(([key, each]) => [key, sorted(each)]),
          )
        : value;
  const lastAppliedOf = ({ apiVersion, kind, metadata, spec }: KubeObject) =>
    `${JSON.stringify(sorted({ apiVersion, kind, metadata: { annotations: {}, name: metadata.name }, spec }))}\n`;

  // A kubectl that keeps the ExtensionConfigs that it is given, as the API server does: it writes what a server adds, and
  // the moment of the run in the creation, and drops the status of an object that is created.
  function fakeCluster(held: readonly KubeObject[] = []) {
    const stored = new Map(held.map((object) => [object.metadata.name, structuredClone(object)]));
    const requests: string[][] = [];
    const read = (input = "") => (JSON.parse(input) as { items: KubeObject[] }).items;
    const print = (items: readonly KubeObject[]) => JSON.stringify({ apiVersion: "v1", kind: "List", items });

    return {
      stored,
      requests,
      run: (args: string[], options?: { input?: string }) => {
        requests.push(args);
        if (args[0] === "delete") {
          for (const name of args.slice(2)) stored.delete(name);
          return "";
        }
        if (args[0] === "create") {
          const created = read(options?.input).map((object) => {
            const { status: _status, ...rest } = object;

            return {
              ...rest,
              metadata: {
                ...object.metadata,
                creationTimestamp: RUN_AT,
                generation: 1,
                resourceVersion: "1",
                uid: `uid-${object.metadata.name}`,
              },
            } as KubeObject;
          });

          for (const object of created) stored.set(object.metadata.name, object);
          return print(created);
        }
        if (args[0] === "replace") {
          for (const object of read(options?.input)) {
            const before = stored.get(object.metadata.name) as KubeObject;

            // A status is written over the version that was read, or the server refuses it.
            expect(object.metadata.resourceVersion).toBe(before.metadata.resourceVersion);
            stored.set(object.metadata.name, { ...before, status: object.status });
          }
          return "";
        }
        if (args[0] === "get") {
          return print(args.slice(2).flatMap((name) => stored.get(name) ?? []));
        }
        throw new Error(`No such request: ${args.join(" ")}`);
      },
    };
  }

  // A folder with a file of ExtensionConfigs of its own.
  function folderWith(items: readonly KubeObject[]): string {
    const folder = mkdtempSync(join(tmpdir(), "extension-configs-"));

    writeFileSync(join(folder, EXTENSION_CONFIGS_FILE), stringifyDocuments(items as never));
    return folder;
  }

  it("are seven, in one file beside the folders of the sets, written as the scripts write one, with no namespace and no generation, and go with a state of the sets", () => {
    const text = readFileSync(join(setsFolder, EXTENSION_CONFIGS_FILE), "utf8");
    const state = SET_STATES.find((each) => each.name === EXTENSION_CONFIGS_STATE);

    expect(names).toEqual([
      "ca-pending",
      "discovered",
      "never",
      "not-discovered",
      "paused",
      "selected",
      "with-settings",
    ]);
    expect(stringifyDocuments(parseDocuments(text))).toBe(text);
    // The writer names a file after its kind: this one is named after the plural, and stands in no set.
    expect([...fixtureFiles(objects).values()]).toEqual([text]);
    for (const object of objects) {
      expect(object.apiVersion).toBe("runtime.cluster.x-k8s.io/v1beta2");
      expect(object.metadata.namespace).toBeUndefined();
      expect(object.metadata.generation).toBeUndefined();
      expect(applyPlan(object, 0)).toMatchObject({ changes: [], deleting: false });
      expect(timesInsideText(object)).toEqual([]);
      // Every service that they name is of the namespace of that state.
      const { service } = (object.spec as { clientConfig: { service?: { namespace: string } } }).clientConfig;

      if (service !== undefined) expect(service.namespace).toBe(state?.namespace);
    }
    expect(EXTENSION_CONFIG_RESOURCE).toBe("extensionconfigs.v1beta2.runtime.cluster.x-k8s.io");
  });

  it("hold each text that no view may show at its place, the bundle in the base64 of its field, and nothing else that a capture leaves out but the last applied configuration of one", () => {
    const marked = (value: unknown, path = ""): string[] =>
      typeof value === "string"
        ? value.includes(MARK) || Buffer.from(value, "base64").toString("latin1").startsWith(MARK)
          ? [path]
          : []
        : value !== null && typeof value === "object"
          ? Object.entries(value).flatMap(([key, each]) => marked(each, path === "" ? key : `${path}.${key}`))
          : [];

    expect(
      Object.fromEntries(objects.map((object) => [object.metadata.name, marked(object)]).filter(([, at]) => at.length)),
    ).toEqual({
      discovered: ["spec.clientConfig.service.path"],
      "not-discovered": [
        `metadata.annotations.${LAST_APPLIED}`,
        "spec.clientConfig.url",
        "status.conditions.0.message",
        "status.deprecated.v1beta1.conditions.0.message",
      ],
      "with-settings": ["spec.clientConfig.caBundle", "spec.settings.logLevel", "spec.settings.registry"],
    });
    for (const object of objects) {
      const { leftOut } = cleanObject(object, 0);

      expect(leftOut, object.metadata.name).toEqual([]);
      expect(object.metadata.annotations?.[LAST_APPLIED] === undefined, object.metadata.name).toBe(
        object.metadata.name !== "not-discovered",
      );
    }
    // The text that kubectl writes, so that the apply of the scripts leaves the one of the file.
    expect(named("not-discovered").metadata.annotations?.[LAST_APPLIED]).toBe(lastAppliedOf(named("not-discovered")));
  });

  it("refuse in their file an object of another kind, one of another group and one that names a namespace", () => {
    const folders: string[] = [];
    const reading = (change: Partial<KubeObject>) => () => {
      const folder = folderWith([{ ...named("never"), ...change }]);

      folders.push(folder);
      return readExtensionConfigs(folder);
    };

    try {
      expect(reading({})()).toEqual([named("never")]);
      expect(reading({ kind: "Secret" })).toThrow(/Secret.*of extension-configs\.yaml is no ExtensionConfig/);
      expect(reading({ apiVersion: "runtime.example.com/v1" })).toThrow(/is no ExtensionConfig/);
      expect(reading({ metadata: { name: "never", namespace: "default" } })).toThrow(
        /of extension-configs\.yaml names a namespace, which an ExtensionConfig does not have/,
      );
    } finally {
      for (const folder of folders) rmSync(folder, { recursive: true });
    }
  });

  it("are removed by their seven names, never by their kind alone, whether they are there or not", () => {
    const other = { ...named("never"), metadata: { name: "of-the-cluster" } };
    const { run, requests, stored } = fakeCluster([...objects, other]);

    removeExtensionConfigs(run, objects);
    expect(requests).toEqual([
      ["delete", EXTENSION_CONFIG_RESOURCE, ...names, "--ignore-not-found", "--wait", "--timeout", "60s"],
    ]);
    expect([...stored.keys()]).toEqual(["of-the-cluster"]);
  });

  it("are applied in place of those of an earlier run, the objects then the status of each that has one, their times moved to the run, and read back with no difference", () => {
    const old = { ...named("never"), spec: { settings: { stale: "yes" } } };
    const { run, requests, stored } = fakeCluster([old]);

    applyExtensionConfigs(run, objects, RUN_AT);
    expect(requests).toEqual([
      ["delete", EXTENSION_CONFIG_RESOURCE, ...names, "--ignore-not-found", "--wait", "--timeout", "60s"],
      ["create", "--output", "json", "--filename", "-"],
      ["replace", "--subresource", "status", "--output", "name", "--filename", "-"],
    ]);
    expect([...stored.keys()]).toEqual(names);
    expect(stored.get("never")?.status).toBeUndefined();
    expect(stored.get("never")?.spec).toEqual(named("never").spec);
    // Its condition is of 40 minutes before the capture, so of 30 minutes before the capture once it moved by ten.
    expect(stored.get("discovered")?.status?.conditions).toMatchObject([
      { type: "Discovered", lastTransitionTime: "2025-12-31T23:30:02Z" },
      { type: "Paused", lastTransitionTime: "2025-12-31T23:30:00Z" },
    ]);
    expect(stored.get("not-discovered")?.metadata.annotations?.[LAST_APPLIED]).toBe(
      lastAppliedOf(named("not-discovered")),
    );

    requests.length = 0;
    expect(checkExtensionConfigs(run, objects, RUN_AT)).toEqual([]);
    expect(requests).toEqual([["get", EXTENSION_CONFIG_RESOURCE, ...names, "--ignore-not-found", "--output", "json"]]);
  });

  it("send no status when none has one", () => {
    const { run, requests } = fakeCluster();

    applyExtensionConfigs(run, [named("never")], RUN_AT);
    expect(requests.map(([verb]) => verb)).toEqual(["delete", "create"]);
  });

  it.each([
    ["a generation", { generation: 2 }, /has generation 2, which the scripts cannot give a ExtensionConfig/],
    [
      "a deletion",
      { generation: 2, deletionTimestamp: "2025-12-31T23:59:00Z" },
      /never is being deleted, which the scripts cannot give an ExtensionConfig/,
    ],
  ])("are refused before any request when one has %s, which the scripts cannot give it", (_what, metadata, words) => {
    const { run, requests } = fakeCluster();
    const object = named("never");

    expect(() =>
      applyExtensionConfigs(
        run,
        [named("discovered"), { ...object, metadata: { ...object.metadata, ...metadata } }],
        RUN_AT,
      ),
    ).toThrow(words);
    expect(requests).toEqual([]);
  });

  it("are read back with the difference of each: one that is gone, a field, and a last applied configuration that is said to differ with neither of its texts", () => {
    const { run, stored } = fakeCluster();
    const configuration = (text: string | undefined, name: string) => {
      const object = stored.get(name) as KubeObject;
      const { [LAST_APPLIED]: _text, ...annotations } = object.metadata.annotations ?? {};

      stored.set(name, {
        ...object,
        metadata: {
          ...object.metadata,
          annotations: { ...annotations, ...(text === undefined ? {} : { [LAST_APPLIED]: text }) },
        },
      });
    };
    const differs = (name: string) =>
      expect.stringMatching(new RegExp(`${name}\\.metadata\\.annotations\\.${LAST_APPLIED}: differs$`));

    applyExtensionConfigs(run, objects, RUN_AT);
    // Another text, none where the file has one, and one where it has none.
    configuration('{"spec":{"clientConfig":{"url":"https://never-shown-other@x"}}}', "not-discovered");
    expect(checkExtensionConfigs(run, objects, RUN_AT)).toEqual([differs("not-discovered")]);
    configuration(undefined, "not-discovered");
    expect(checkExtensionConfigs(run, objects, RUN_AT)).toEqual([differs("not-discovered")]);
    configuration(lastAppliedOf(named("not-discovered")), "not-discovered");
    expect(checkExtensionConfigs(run, objects, RUN_AT)).toEqual([]);
    configuration('{"spec":{"clientConfig":{"url":"https://never-shown-other@x"}}}', "never");
    expect(checkExtensionConfigs(run, objects, RUN_AT)).toEqual([differs("never")]);
    configuration(undefined, "never");

    // A field of the spec, by its path, then an object that is gone.
    stored.set("never", {
      ...(stored.get("never") as KubeObject),
      spec: { ...named("never").spec, settings: { more: "x" } },
    });
    expect(checkExtensionConfigs(run, objects, RUN_AT)).toEqual([expect.stringMatching(/never\.spec\.settings/)]);
    stored.delete("never");

    const gone = checkExtensionConfigs(run, objects, RUN_AT);

    expect(gone).toHaveLength(1);
    expect(gone[0]).toMatch(/never/);
    // Nothing of what was compared is changed.
    expect(readExtensionConfigs(setsFolder)).toEqual(objects);
    expect(extensionConfigDifferences(objects, objects, 0)).toEqual([]);
  });
});

describe("the fixture sets of the repository", () => {
  const setsFolder = join(root, FIXTURES_FOLDER);
  // The versions of Kubernetes of the objects of a set, asked and reported.
  const versionsOf = (objects: readonly KubeObject[]) =>
    objects.flatMap(({ spec, status }) => [spec?.version, status?.version]).filter((each) => each !== undefined);

  it.each(SET_STATES.map((state) => [state.name, state]))(
    "%s is written as the scripts write it, in its namespace, with every owner and nothing that a capture leaves out",
    (_name, state) => {
      const folder = join(setsFolder, state.name);
      const files = readdirSync(folder).filter((file) => file.endsWith(".yaml"));
      const objects = readFixtureSet(folder);

      expect(readdirSync(folder)).toContain("README.md");
      expect(objects.length).toBeGreaterThan(0);
      // Each file is a fixed point of the writer: what yamlfmt and yamllint were checked on.
      for (const file of files) {
        const text = readFileSync(join(folder, file), "utf8");

        expect(stringifyDocuments(parseDocuments(text))).toBe(text);
      }
      expect(fixtureFiles(objects)).toEqual(
        new Map(files.map((file) => [file, readFileSync(join(folder, file), "utf8")])),
      );
      expect(() => creationLevels(objects)).not.toThrow();
      for (const object of objects) {
        expect(object.metadata.namespace).toBe(state.namespace);
        expect(["Secret", "ConfigMap"]).not.toContain(object.kind);
        expect(cleanObject(object, 0)).toEqual({ object, leftOut: [] });
        expect(timesInsideText(object)).toEqual([]);
        // The first tier can give the object its generation.
        expect(() => applyPlan(object, 0)).not.toThrow();
      }
    },
  );

  // A state of PENDING_SETS has no set yet, and so no README.
  it.each(
    FIXTURE_STATES.filter((state) => state.capture && SET_STATES.includes(state)).map((state) => [state.name, state]),
  )("%s has the README that the scripts write for it", (_name, state) => {
    const folder = join(setsFolder, state.name);
    const readme = readFileSync(join(folder, "README.md"), "utf8");
    const { clusterApi } = readPins(root).pins;
    // The versions that the set names, not those of the pins: it keeps the ones that wrote it when the pins move
    // (SPEC-0002, "Notes and deviations", the decision of 2026-12-25). Only that of an upgrade names `upgradeFrom`, which
    // the README of another does not use.
    const versions = {
      upgradeFrom: clusterApi.workloadKubernetesUpgradeFrom,
      ...readmeVersions(readme),
    };
    // What a capture left out of A3 is not in the files any more: the README is what says it.
    const leftOut = [
      ...(/What SPEC-0001 A3 forbids showing is left out:([^]*)$/.exec(readme)?.[1] ?? "").matchAll(/`([^`]+)`/g),
    ].map((match) => match[1]);

    expect(readme).toBe(fixtureReadme(state, readFixtureSet(folder), leftOut, versions));
    // The text alone gives the versions above, so the objects hold them: each is that of one of them.
    expect(versionsOf(readFixtureSet(folder))).toEqual(
      expect.arrayContaining(
        Object.entries(readmeVersions(readme)).flatMap(([of, it]) => (of === "clusterApi" ? [] : [it])),
      ),
    );
  });

  // The definitions of the pins are not in the repository, and `e2e:fixtures:check` is what asks them of every field:
  // this holds the one field of the sets that those of v1.15 no longer have, which stops the apply at its set.
  it("has no DevMachinePool with status.ready, which the definition of v1.15 refuses (SPEC-0002, Notes and deviations)", () => {
    const pools = SET_STATES.flatMap((state) =>
      readFixtureSet(join(setsFolder, state.name))
        .filter((object) => object.kind === "DevMachinePool")
        .map((object) => [state.name, object.status && "ready" in object.status]),
    );

    expect(pools.sort()).toEqual([
      ["bootstrap-content", false],
      ...Array.from({ length: 8 }, () => ["machine-pool-states", false]),
      ["machine-pool-without-machines", false],
      ["machine-pools", false],
      ["no-status", undefined],
      ["topology-states", false],
    ]);
  });

  it("names in the README of every set the release that wrote it, that of the pins or an earlier one, never a later one", () => {
    const pinned = readPins(root).pins.clusterApi.version;
    const accepted = (release: string) => compareReleases(release, pinned) <= 0;
    const releases = Object.fromEntries(
      SET_STATES.map((state) => [
        state.name,
        fixtureRelease(readFileSync(join(setsFolder, state.name, "README.md"), "utf8")),
      ]),
    );
    const at = (release: string) => Object.keys(releases).filter((name) => releases[name] === release);

    expect(accepted(pinned)).toBe(true);
    expect(accepted("v1.14.4")).toBe(true);
    expect(accepted(pinned.replace(/\d+$/, (patch) => String(Number(patch) + 1)))).toBe(false);
    expect(Object.entries(releases).filter(([, release]) => !accepted(release))).toEqual([]);
    // The sets by release: one captured again, or written again, is a deliberate change of this list.
    expect(at("v1.15.1").sort()).toEqual([
      "bootstrap-content",
      "ip-addresses",
      "machine-pool-states",
      "machine-pool-without-machines",
      "machine-pools",
    ]);
    expect(at("v1.14.4")).toHaveLength(SET_STATES.length - 5);
  });

  it.each(["healthy", "upgrading", "no-status"])(
    "reads back from the README that the scripts write for %s the versions that it was given",
    (name) => {
      const state = FIXTURE_STATES.find((each) => each.name === name) as FixtureState;
      const given = { clusterApi: "v1.2.3", kubernetes: "v1.50.1", upgradeFrom: "v1.49.2" };
      const readme = fixtureReadme(state, readFixtureSet(join(setsFolder, name)), [], given);
      const { upgradeFrom, ...others } = given;

      const read = name === "upgrading" ? { ...others, upgradeFrom } : others;

      expect(readmeVersions(readme)).toEqual(read);
      // What comes before the release says how the state is reached, and may name another Kubernetes.
      expect(
        readmeVersions(
          `From one made at Kubernetes \`v1.0.1\`, upgrading to \`v1.1.1\`, at Kubernetes \`v1.1.1\`.\n\n${readme}`,
        ),
      ).toEqual(read);
      expect(() => readmeVersions(readme.replace("`v1.2.3`", "at a release"))).toThrow(
        "The README names no release of Cluster API",
      );
      expect(() => readmeVersions(readme.replaceAll("Kubernetes", "the version"))).toThrow(
        "The README names no Kubernetes of its objects",
      );
    },
  );

  it("refuses a README that names two releases of Cluster API, and reads one whose lines break between its words", () => {
    expect(fixtureRelease("written by the controllers of Cluster\nAPI\n`v1.2.3`")).toBe("v1.2.3");
    expect(() => fixtureRelease("Cluster API `v1.2.3`, then Cluster API `v1.2.4`")).toThrow(
      "The README names more than one release of Cluster API: v1.2.3, v1.2.4",
    );
  });

  it.each(KAMAJI_STATES.map((state) => [state.name, state]))(
    "%s has the README that the scripts write for a Kamaji set, with the run and the row of clusterctl that it records (SPEC-0028, P6)",
    (_name, state) => {
      const folder = join(setsFolder, state.name);
      const readme = readFileSync(join(folder, "README.md"), "utf8");
      const { pins } = readPins(root);
      const objects = readFixtureSet(folder);
      const leftOut = [
        ...(/What SPEC-0001 A3 forbids showing is left out:([^]*?)\n\n/.exec(readme)?.[1] ?? "").matchAll(/`([^`]+)`/g),
      ].map((match) => match[1]);
      // The run and the row are records of the capture, which the README alone holds.
      const run = /Captured by the run (\S+) of the workflow/.exec(readme.replace(/\n(?!\n|- )/g, " "))?.[1];

      expect(versionsOf(objects)).toContain(kamajiReadmeVersions(readme).tenant);
      if (run !== undefined) {
        expect(run).toMatch(
          /^https:\/\/github\.com\/freelensapp\/freelens-capi-extension\/actions\/runs\/\d+\/attempts\/\d+$/,
        );
      }
      expect(readme).toBe(
        kamajiReadme(state, objects, leftOut, {
          // The versions that the set names, not those of the pins (SPEC-0028, "Notes and deviations", the amendment of
          // 2026-12-25). `upgradeTo` and `refused` are named by one set each, and no other README uses them.
          versions: {
            upgradeTo: pins.clusterApi.workloadKubernetesVersion,
            refused: nextMinor(pins.clusterApi.workloadKubernetesVersion),
            ...kamajiReadmeVersions(readme),
          },
          run,
          row: readmeRecords(readme).row,
          files: fixtureFiles(objects),
        }),
      );
    },
  );

  it.each(["kamaji-healthy", "kamaji-upgrading", "kamaji-version-refused"])(
    "reads back from the README that the scripts write for %s the versions that it was given (SPEC-0028, P6)",
    (name) => {
      const state = KAMAJI_STATES.find((each) => each.name === name) as KamajiState;
      const folder = join(setsFolder, name);
      const objects = readFixtureSet(folder);
      const always = { clusterApi: "v1.2.3", provider: "v0.4.5", kamaji: "26.7.8-edge", tenant: "v1.49.2" };
      const readme = kamajiReadme(state, objects, [], {
        versions: { ...always, upgradeTo: "v1.50.1", refused: "v1.51.0" },
        run: "https://github.com/freelensapp/freelens-capi-extension/actions/runs/1/attempts/1",
        row: readmeRecords(readFileSync(join(folder, "README.md"), "utf8")).row,
        files: fixtureFiles(objects),
      });

      expect(kamajiReadmeVersions(readme)).toEqual({
        ...always,
        ...(name === "kamaji-upgrading" && { upgradeTo: "v1.50.1" }),
        ...(name === "kamaji-version-refused" && { refused: "v1.51.0" }),
      });
      expect(() => kamajiReadmeVersions(readme.replaceAll("`v1.2.3`", "at a release"))).toThrow(
        "The README names no release of Cluster API",
      );
      expect(() => kamajiReadmeVersions(readme.replaceAll("`26.7.8-edge`", "at a release"))).toThrow(
        "The README names no release of the Kamaji provider and of Kamaji",
      );
      expect(() => kamajiReadmeVersions(readme.replaceAll("`v1.49.2`", "at a version"))).toThrow(
        "The README names no Kubernetes of its tenant",
      );
    },
  );

  it("names in the READMEs of the Kamaji sets the one run of CI that captured them, or none (SPEC-0028, P7)", () => {
    const runs = KAMAJI_STATES.map(
      (state) =>
        /Captured by the run (\S+) of the workflow/.exec(
          readFileSync(join(setsFolder, state.name, "README.md"), "utf8").replace(/\n(?!\n|- )/g, " "),
        )?.[1],
    );

    expect(runs).toHaveLength(9);
    expect(new Set(runs.filter((run) => run !== undefined)).size).toBeLessThanOrEqual(1);
  });

  it("holds each file of a Kamaji set as the SHA-256 that its README gives it (SPEC-0028, P8)", () => {
    const found: string[] = [];

    for (const state of KAMAJI_STATES) {
      const folder = join(setsFolder, state.name);
      const { digests } = readmeRecords(readFileSync(join(folder, "README.md"), "utf8"));
      const files = readdirSync(folder).filter((file) => file.endsWith(".yaml"));

      expect([...digests.keys()].sort(), state.name).toEqual([...files].sort());
      for (const file of files) {
        const digest = sha256(readFileSync(join(folder, file)));

        if (digest !== digests.get(file))
          found.push(`${state.name}/${file}: ${digest}, its README ${digests.get(file)}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("holds no checksum in a Kamaji set but the fixed value of the cleaning (SPEC-0028, P6)", () => {
    const checksums: string[] = [];
    // The path and the value of every checksum of a value, a string that is not empty under a key named checksum.
    const walk = (value: unknown, path: string): void => {
      if (Array.isArray(value)) value.forEach((item, index) => walk(item, `${path}[${index}]`));
      else if (typeof value === "object" && value !== null) {
        for (const [key, item] of Object.entries(value)) {
          if (key === "checksum" && typeof item === "string" && item !== "") checksums.push(`${path}.${key} ${item}`);
          else walk(item, `${path}.${key}`);
        }
      }
    };

    for (const state of KAMAJI_STATES) {
      for (const object of readFixtureSet(join(setsFolder, state.name))) {
        walk(object, `${state.name}: ${object.kind} ${object.metadata.name} `);
      }
    }
    expect(checksums.length).toBeGreaterThan(0);
    expect(checksums.filter((checksum) => !checksum.endsWith(` ${FIXTURE_CHECKSUM}`))).toEqual([]);
  });

  it("holds no capacity but the one of the fixtures, in any object of any set", () => {
    // The paths of every capacity of a value that is not the one of the fixtures, wherever it is.
    const otherCapacities = (value: unknown, path: string): string[] => {
      if (Array.isArray(value)) return value.flatMap((item, index) => otherCapacities(item, `${path}[${index}]`));
      if (typeof value !== "object" || value === null) return [];
      return Object.entries(value).flatMap(([key, item]) =>
        key === "capacity" && !isDeepStrictEqual(item, HOST_CAPACITY)
          ? [`${path}.${key}`]
          : otherCapacities(item, `${path}.${key}`),
      );
    };
    const found = SET_STATES.flatMap((state) =>
      readFixtureSet(join(setsFolder, state.name)).flatMap((object) =>
        otherCapacities(object, `${state.name}: ${object.kind} ${object.metadata.name} `),
      ),
    );

    expect(found).toEqual([]);
  });

  it("holds in topology-states each text that no view may show, at the place that the text names, in the class topology-full and in its Cluster (SPEC-0012, P15)", () => {
    const objects = readFixtureSet(join(setsFolder, "topology-states"));
    // Each marked text of the spec of an object with its place: the keys on the way to it, with no position in a list.
    const marks = (value: unknown, place: string): string[] => {
      if (typeof value === "string") {
        return [...value.matchAll(/never-shown-[a-z-]+/g)].map(([text]) => `${text}: ${place}`);
      }
      return Object.entries(value ?? {}).flatMap(([key, item]) =>
        marks(item, Array.isArray(value) ? place : `${place}.${key}`),
      );
    };
    const marksOf = (kind: string, name: string) => {
      const object = objects.find((each) => each.kind === kind && each.metadata.name === name);

      return [...new Set(marks(object?.spec, "spec"))].sort();
    };

    expect(marksOf("ClusterClass", "topology-full")).toEqual([
      "never-shown-default: spec.variables.schema.openAPIV3Schema.default",
      "never-shown-enabled-if: spec.patches.enabledIf",
      "never-shown-enum-entry: spec.variables.schema.openAPIV3Schema.enum",
      "never-shown-example: spec.variables.schema.openAPIV3Schema.example",
      "never-shown-handler: spec.patches.external.discoverVariablesExtension",
      "never-shown-handler: spec.patches.external.generatePatchesExtension",
      "never-shown-handler: spec.patches.external.validateTopologyExtension",
      "never-shown-patch-description: spec.patches.description",
      "never-shown-patch-template: spec.patches.definitions.jsonPatches.valueFrom.template",
      "never-shown-patch-value: spec.patches.definitions.jsonPatches.value",
      "never-shown-schema-description: spec.variables.schema.openAPIV3Schema.description",
      "never-shown-setting: spec.patches.external.settings.policy-source",
      "never-shown-validation-message: spec.variables.schema.openAPIV3Schema.x-kubernetes-validations.message",
      "never-shown-validation-rule: spec.variables.schema.openAPIV3Schema.x-kubernetes-validations.rule",
      "never-shown-variable-metadata: spec.variables.deprecatedV1Beta1Metadata.labels.example.com/origin",
      "never-shown-variable-metadata: spec.variables.schema.openAPIV3Schema.x-metadata.annotations.example.com/origin",
    ]);
    expect(marksOf("Cluster", "freelens-capi-topology-states")).toEqual([
      "never-shown-override-value: spec.topology.workers.machineDeployments.variables.overrides.value",
      "never-shown-variable-value: spec.topology.variables.value",
    ]);
  });

  it("holds in ip-addresses pools that the definitions of the test environment serve, with the fields of their schema, and every pool that a claim or an address names but two (SPEC-0015, P15)", () => {
    const objects = readFixtureSet(join(setsFolder, "ip-addresses"));
    const pools = objects.filter((object) => object.apiVersion.startsWith(`${IPAM_POOL_GROUP}/`));
    const definitions = ipamPoolDefinitions().map((text) => (parseDocuments(text) as Record<string, any>[])[0]);
    const nameOf = (kind: unknown, name: unknown) => `${kind} ${name}`;

    expect(pools.map((pool) => nameOf(pool.kind, pool.metadata.name))).toEqual([
      "AddressPool not-ready",
      "AddressPool ready",
      "PrefixPool unreported",
    ]);
    for (const pool of pools) {
      const definition = definitions.find(({ spec }) => spec.names.kind === pool.kind);
      const version = definition?.spec.versions.find(({ storage }: Record<string, unknown>) => storage);
      const { properties, required } = version.schema.openAPIV3Schema.properties.spec;

      expect(pool.apiVersion).toBe(`${IPAM_POOL_GROUP}/${version.name}`);
      expect(Object.keys(pool.spec ?? {}).filter((field) => !(field in properties))).toEqual([]);
      expect(required.filter((field: string) => !(field in (pool.spec ?? {})))).toEqual([]);
    }

    const named = new Set(pools.map((pool) => nameOf(pool.kind, pool.metadata.name)));
    const missing = objects.flatMap((object) => {
      const pool = object.spec?.poolRef as Record<string, unknown> | undefined;

      if (pool === undefined) return [];
      expect(pool.apiGroup, object.metadata.name).toBe(IPAM_POOL_GROUP);
      return named.has(nameOf(pool.kind, pool.name))
        ? []
        : [`${object.kind} ${object.metadata.name}: ${nameOf(pool.kind, pool.name)}`];
    });

    expect(missing).toEqual([
      "IPAddressClaim no-kind: RetiredPool retired",
      "IPAddressClaim no-pool: AddressPool gone",
    ]);
    expect(definitions.map(({ spec }) => spec.names.kind)).not.toContain("RetiredPool");
  });

  it("holds in health-check-states the texts that no view may show in the one check not-shown, in the two fields of a condition of the Node and in the limit, where the schema takes any text (SPEC-0013, P14)", () => {
    const places: string[] = [];
    const walk = (value: unknown, place: string): void => {
      if (typeof value === "string" && value.includes("never-shown")) places.push(`${place}: ${value}`);
      if (typeof value !== "object" || value === null) return;
      for (const [key, item] of Object.entries(value)) walk(item, `${place}.${key}`);
    };

    for (const object of readFixtureSet(join(setsFolder, "health-check-states"))) {
      walk(object, `${object.kind} ${object.metadata.name}`);
    }
    expect(places.sort()).toEqual([
      "MachineHealthCheck not-shown.spec.checks.unhealthyNodeConditions.0.status: never-shown: a status",
      "MachineHealthCheck not-shown.spec.checks.unhealthyNodeConditions.0.type: never-shown: a type",
      "MachineHealthCheck not-shown.spec.remediation.triggerIf.unhealthyLessThanOrEqualTo: never-shown-limit",
    ]);
  });

  it("gives the paused check of health-check-states the generation that its status has not observed, by a change of its startup timeout and back (SPEC-0013, P14)", () => {
    const checks = readFixtureSet(join(setsFolder, "health-check-states")).filter(
      (object) => object.kind === "MachineHealthCheck",
    );
    const paused = checks.find((object) => object.metadata.name === "own-pause") as KubeObject;
    const timeout = (seconds: number) => ({ spec: { checks: { nodeStartupTimeoutSeconds: seconds } } });
    const plan = applyPlan(paused, 0);

    expect(checks.filter((object) => object.metadata.generation !== undefined)).toEqual([paused]);
    expect(paused.metadata.annotations).toEqual({ "cluster.x-k8s.io/paused": "" });
    expect(paused.metadata.generation).toBe(2);
    expect(paused.status?.observedGeneration).toBe(1);
    expect(paused.spec).toMatchObject({ checks: { nodeStartupTimeoutSeconds: 600 } });
    expect(plan.create).toMatchObject(timeout(0));
    expect(plan.changes).toEqual([timeout(600)]);
    // One more generation starts from the value of the set, and comes back to it.
    expect(applyPlan({ ...paused, metadata: { ...paused.metadata, generation: 3 } }, 0).changes).toEqual([
      timeout(0),
      timeout(600),
    ]);
  });

  // The canary of SPEC-0014 ("Safety", 3): a marked text at each place of a KubeadmConfig whose text no view may show,
  // one mark for each place, so that a mark found in a view says where it comes from.
  describe("holds in bootstrap-content each text that no view may show (SPEC-0014, P3)", () => {
    const objects = readFixtureSet(join(setsFolder, "bootstrap-content"));
    const PREFIX = "freelens-capi-bootstrap-content";
    const specOf = (kind: string, name: string) =>
      objects.find((each) => each.kind === kind && each.metadata.name === name)?.spec as Record<string, unknown>;
    // Every text of a configuration with its place: the keys on the way to it, with no position in a list.
    const textsOf = (value: unknown, place = ""): [text: string, place: string][] => {
      if (typeof value === "string") return [[value, place]];
      if (Array.isArray(value)) return value.flatMap((item) => textsOf(item, place));
      if (typeof value !== "object" || value === null) return [];
      return Object.entries(value).flatMap(([key, item]) => textsOf(item, place === "" ? key : `${place}.${key}`));
    };
    const marksOf = (configuration: unknown) => [
      ...new Set(
        textsOf(configuration).flatMap(([text, place]) =>
          [...text.matchAll(/never-shown-[a-z-]*[a-z]/g)].map(([mark]) => `${mark}: ${place}`),
        ),
      ),
    ];
    const configs: Readonly<Record<string, Record<string, unknown>>> = Object.fromEntries(
      objects
        .filter((each) => each.kind === "KubeadmConfig")
        .map((each) => [each.metadata.name.slice(PREFIX.length + 1), each.spec as Record<string, unknown>]),
    );
    const controlPlane = specOf("KubeadmControlPlane", `${PREFIX}-control-plane`)?.kubeadmConfigSpec;
    const template = (specOf("KubeadmConfigTemplate", "bootstrap-content-worker")?.template as { spec: unknown }).spec;
    const everyConfiguration = [...Object.values(configs), controlPlane, template];

    it.each<[string, string[]]>([
      [
        "control-plane-n4k7d",
        [
          "never-shown-cp-api-server-arg: clusterConfiguration.apiServer.extraArgs.name",
          "never-shown-cp-api-server-value: clusterConfiguration.apiServer.extraArgs.value",
          "never-shown-cp-boot-command: bootCommands",
          "never-shown-cp-cert-san: clusterConfiguration.apiServer.certSANs",
          "never-shown-cp-etcd-directory: clusterConfiguration.etcd.local.dataDir",
          "never-shown-cp-file-content: files.content",
          "never-shown-cp-file-key: files.contentFrom.secret.key",
          "never-shown-cp-file-owner: files.owner",
          "never-shown-cp-file-path: files.path",
          "never-shown-cp-file-secret: files.contentFrom.secret.name",
          "never-shown-cp-filesystem-device: diskSetup.filesystems.device",
          "never-shown-cp-filesystem-label: diskSetup.filesystems.label",
          "never-shown-cp-filesystem-option: diskSetup.filesystems.extraOpts",
          "never-shown-cp-filesystem-partition: diskSetup.filesystems.partition",
          "never-shown-cp-filesystem-replaced: diskSetup.filesystems.replaceFS",
          "never-shown-cp-filesystem-type: diskSetup.filesystems.filesystem",
          "never-shown-cp-init-kubelet-arg: initConfiguration.nodeRegistration.kubeletExtraArgs.name",
          "never-shown-cp-init-kubelet-value: initConfiguration.nodeRegistration.kubeletExtraArgs.value",
          "never-shown-cp-init-socket: initConfiguration.nodeRegistration.criSocket",
          "never-shown-cp-mount-device: mounts",
          "never-shown-cp-mount-point: mounts",
          "never-shown-cp-ntp-server: ntp.servers",
          "never-shown-cp-partition-device: diskSetup.partitions.device",
          "never-shown-cp-password-key: users.passwdFrom.secret.key",
          "never-shown-cp-password-secret: users.passwdFrom.secret.name",
          "never-shown-cp-post-command: postKubeadmCommands",
          "never-shown-cp-pre-command: preKubeadmCommands",
          "never-shown-cp-second-pre-command: preKubeadmCommands",
          "never-shown-cp-second-user-name: users.name",
          "never-shown-cp-secret-file-path: files.path",
          "never-shown-cp-user-gecos: users.gecos",
          "never-shown-cp-user-groups: users.groups",
          "never-shown-cp-user-home: users.homeDir",
          "never-shown-cp-user-name: users.name",
          "never-shown-cp-user-password: users.passwd",
          "never-shown-cp-user-primary-group: users.primaryGroup",
          "never-shown-cp-user-shell: users.shell",
          "never-shown-cp-user-ssh-key: users.sshAuthorizedKeys",
          "never-shown-cp-user-sudo: users.sudo",
        ],
      ],
      [
        "md-0-x6v2r-q8wzt",
        [
          "never-shown-md-additional-config: ignition.containerLinuxConfig.additionalConfig",
          "never-shown-md-ca-hash: joinConfiguration.discovery.bootstrapToken.caCertHashes",
          "never-shown-md-endpoint: joinConfiguration.discovery.bootstrapToken.apiServerEndpoint",
          "never-shown-md-file-content: files.content",
          "never-shown-md-file-owner: files.owner",
          "never-shown-md-file-path: files.path",
          "never-shown-md-kubelet-arg: joinConfiguration.nodeRegistration.kubeletExtraArgs.name",
          "never-shown-md-kubelet-value: joinConfiguration.nodeRegistration.kubeletExtraArgs.value",
          "never-shown-md-pre-command: preKubeadmCommands",
          "never-shown-md-template-name: files.content",
          "never-shown-md-token: joinConfiguration.discovery.bootstrapToken.token",
          "never-shown-md-user-name: users.name",
          "never-shown-md-user-ssh-key: users.sshAuthorizedKeys",
          "never-shown-perm: files.permissions",
        ],
      ],
      [
        "worker-1",
        [
          "never-shown-worker-ca-path: joinConfiguration.caCertPath",
          "never-shown-worker-mount-device: mounts",
          "never-shown-worker-mount-point: mounts",
          "never-shown-worker-node-name: joinConfiguration.nodeRegistration.name",
          "never-shown-worker-ntp-server: ntp.servers",
          "never-shown-worker-post-command: postKubeadmCommands",
          "never-shown-worker-second-mount-device: mounts",
          "never-shown-worker-second-mount-point: mounts",
        ],
      ],
      [
        "mp-0",
        [
          "never-shown-pool-ca-hash: joinConfiguration.discovery.bootstrapToken.caCertHashes",
          "never-shown-pool-endpoint: joinConfiguration.discovery.bootstrapToken.apiServerEndpoint",
          "never-shown-pool-file-key: files.contentFrom.secret.key",
          "never-shown-pool-file-path: files.path",
          "never-shown-pool-file-secret: files.contentFrom.secret.name",
          "never-shown-pool-partition-device: diskSetup.partitions.device",
          "never-shown-pool-password-key: users.passwdFrom.secret.key",
          "never-shown-pool-password-secret: users.passwdFrom.secret.name",
          "never-shown-pool-preflight-error: joinConfiguration.nodeRegistration.ignorePreflightErrors",
          "never-shown-pool-token: joinConfiguration.discovery.bootstrapToken.token",
          "never-shown-pool-user-name: users.name",
        ],
      ],
    ])("in the KubeadmConfig of %s, at the place that the text names", (name, marks) => {
      expect(marksOf(configs[name]).sort()).toEqual(marks);
    });

    it("each mark at one place alone, the template and the KubeadmControlPlane with those of the configs that they make", () => {
      const places = new Set(everyConfiguration.flatMap(marksOf));
      const marks = [...places].map((each) => each.split(": ")[0]);

      expect(marks.filter((mark, index) => marks.indexOf(mark) !== index)).toEqual([]);
      expect(template).toEqual(configs["md-0-x6v2r-q8wzt"]);
      // A config of the first control plane Machine has no joinConfiguration, which its KubeadmControlPlane keeps for
      // the next ones.
      expect(controlPlane).toMatchObject({ files: configs["control-plane-n4k7d"].files });
      expect(marksOf(controlPlane).filter((each) => !marksOf(configs["control-plane-n4k7d"]).includes(each))).toEqual([
        "never-shown-cp-join-socket: joinConfiguration.nodeRegistration.criSocket",
        "never-shown-cp-join-kubelet-arg: joinConfiguration.nodeRegistration.kubeletExtraArgs.name",
        "never-shown-cp-join-kubelet-value: joinConfiguration.nodeRegistration.kubeletExtraArgs.value",
      ]);
    });

    it("no text without a mark, but for the closed words, one mode of a file and the endpoint that the controller writes", () => {
      const unmarked = everyConfiguration.flatMap((configuration) =>
        textsOf(configuration)
          .filter(([text]) => !text.includes(MARK))
          .map(([text, place]) => `${place}: ${text}`),
      );

      expect([...new Set(unmarked)].sort()).toEqual([
        "clusterConfiguration.controlPlaneEndpoint: 172.19.0.18:6443",
        "diskSetup.partitions.diskLayout.partitionType: Linux",
        "diskSetup.partitions.tableType: gpt",
        "diskSetup.partitions.tableType: mbr",
        "files.contentFormat: Raw",
        "files.contentFormat: Template",
        "files.encoding: gzip+base64",
        "files.permissions: 0640",
        "format: cloud-config",
        "format: ignition",
      ]);
    });

    it("each of the fourteen members of the spec in one config at least, and no defer, which the older release has not", () => {
      expect([...new Set(Object.values(configs).flatMap((config) => Object.keys(config)))].sort()).toEqual([
        "bootCommands",
        "clusterConfiguration",
        "diskSetup",
        "files",
        "format",
        "ignition",
        "initConfiguration",
        "joinConfiguration",
        "mounts",
        "ntp",
        "postKubeadmCommands",
        "preKubeadmCommands",
        "users",
        "verbosity",
      ]);
      expect(JSON.stringify(everyConfiguration)).not.toContain('"defer":');
    });

    it("in the messages of the second and of the fourth config, where the error of the provider names a place", () => {
      const messagesOf = (name: string) =>
        JSON.stringify(objects.find((each) => each.kind === "KubeadmConfig" && each.metadata.name === name)?.status);
      const said = (name: string) => [...new Set(messagesOf(name).match(/never-shown-[a-z-]*[a-z]/g))].sort();

      expect(said(`${PREFIX}-control-plane-n4k7d`)).toEqual([]);
      expect(said(`${PREFIX}-md-0-x6v2r-q8wzt`)).toEqual(["never-shown-md-file-path", "never-shown-md-template-name"]);
      expect(said(`${PREFIX}-worker-1`)).toEqual([]);
      expect(said(`${PREFIX}-mp-0`)).toEqual(["never-shown-pool-file-secret"]);
    });
  });

  it("holds a set for each state, the file of the ExtensionConfigs and nothing else", () => {
    expect(
      readdirSync(setsFolder)
        .filter((entry) => !entry.startsWith("."))
        .sort(),
    ).toEqual([...SET_STATES.map((state) => state.name), EXTENSION_CONFIGS_FILE].sort());
  });
});

describe("the trial of S7", () => {
  const objects = s7Clusters("v1.37.0") as KubeObject[];
  const find = (kind: string, name: string) =>
    objects.find((object) => object.kind === kind && object.metadata.name === name) as KubeObject;
  // The fields of a spec of a Cluster that name its parts or its topology.
  const parts = (spec: Record<string, unknown> | undefined) =>
    ["controlPlaneRef", "infrastructureRef", "topology"].filter((key) => spec?.[key] !== undefined);

  it("has a namespace of its own, and workload clusters named as the scripts name theirs, which down deletes", () => {
    expect(S7.namespace).toMatch(/^freelens-capi-[a-z0-9-]+$/);
    expect(FIXTURE_STATES.map((state) => state.namespace)).not.toContain(S7.namespace);
    for (const name of [S7.noReference, S7.infrastructureOnly, S7.controlPlaneOnly]) {
      expect(name).toMatch(/^freelens-capi-s7-[a-z-]+$/);
    }
    expect(DOWN_WORKLOADS.map((workload) => workload.name)).toEqual(
      expect.arrayContaining([S7.infrastructureOnly, S7.controlPlaneOnly, "freelens-capi-md", "freelens-capi-healthy"]),
    );
  });

  it("writes case 1 with neither reference nor topology, and one field of its spec, which the schema asks", () => {
    const cluster = s7ClusterWithNoReference() as KubeObject;

    expect(cluster.metadata).toEqual({ name: S7.noReference, namespace: S7.namespace });
    expect(parts(cluster.spec)).toEqual([]);
    expect(Object.keys(cluster.spec ?? {})).toEqual(["clusterNetwork"]);
  });

  it("writes case 2 with an infrastructure reference only, labelled for kindnet, and one control plane Machine", () => {
    const cluster = find("Cluster", S7.infrastructureOnly);
    const machine = find("Machine", `${S7.infrastructureOnly}-control-plane-0`);

    expect(parts(cluster.spec)).toEqual(["infrastructureRef"]);
    expect(cluster.metadata.labels).toEqual({ [KINDNET_LABEL.key]: KINDNET_LABEL.value });
    expect(cluster.spec?.infrastructureRef).toMatchObject({ kind: "DevCluster", name: S7.infrastructureOnly });
    expect(find("DevCluster", S7.infrastructureOnly)).toBeDefined();
    expect(machine.metadata.labels).toEqual({ "cluster.x-k8s.io/control-plane": "" });
    expect(machine.spec).toMatchObject({
      clusterName: S7.infrastructureOnly,
      version: "v1.37.0",
      bootstrap: { configRef: { kind: "KubeadmConfig", name: machine.metadata.name } },
      infrastructureRef: { kind: "DevMachine", name: machine.metadata.name },
    });
    expect(find("KubeadmConfig", machine.metadata.name).spec).toHaveProperty("initConfiguration");
    expect(find("DevMachine", machine.metadata.name)).toBeDefined();
  });

  it("writes case 3 with a control plane reference only, to a KubeadmControlPlane of one replica", () => {
    const cluster = find("Cluster", S7.controlPlaneOnly);

    expect(parts(cluster.spec)).toEqual(["controlPlaneRef"]);
    expect(cluster.spec?.controlPlaneRef).toMatchObject({ kind: "KubeadmControlPlane", name: S7.controlPlaneOnly });
    expect(find("KubeadmControlPlane", S7.controlPlaneOnly).spec).toMatchObject({
      replicas: 1,
      version: "v1.37.0",
      machineTemplate: { spec: { infrastructureRef: { kind: "DevMachineTemplate", name: S7.controlPlaneOnly } } },
    });
    expect(find("DevMachineTemplate", S7.controlPlaneOnly)).toBeDefined();
  });

  it("names the containers of case 2 as down takes them: its load balancer, and the node of its Machine", () => {
    // The development provider names the node of a Machine that is not of a MachinePool after the Machine, which is
    // the name of the Cluster with what follows when it starts with it, and the load balancer after the Cluster
    // (test/infrastructure/docker/internal/controllers/backends/docker/dockermachine_backend.go:809-814;
    // test/infrastructure/docker/internal/docker/util.go:47-53; loadbalancer.go:103).
    const machine = find("Machine", `${S7.infrastructureOnly}-control-plane-0`).metadata.name;
    const labels = (role: string) => ({
      Labels: { "io.x-k8s.kind.cluster": S7.infrastructureOnly, "io.x-k8s.kind.role": role },
    });
    const containers = [
      { Id: "load-balancer", Name: `/${S7.infrastructureOnly}-lb`, Config: labels("external-load-balancer") },
      { Id: "node", Name: `/${machine}`, Config: labels("control-plane") },
    ];

    expect(machine.startsWith(`${S7.infrastructureOnly}-`)).toBe(true);
    expect(workloadContainerIds(containers, S7.infrastructureOnly)).toEqual(["load-balancer", "node"]);
    // One character shorter, it would be the name that kind gives a node, and down would leave every container.
    expect(() =>
      workloadContainerIds(
        [
          ...containers,
          { Id: "kind", Name: `/${S7.infrastructureOnly}-control-plane`, Config: labels("control-plane") },
        ],
        S7.infrastructureOnly,
      ),
    ).toThrow(/is not one that the development provider makes/);
  });

  it("writes every object in the namespace of the trial, at v1beta2", () => {
    expect(objects).toHaveLength(8);
    for (const object of objects) {
      expect(object.metadata.namespace, `${object.kind} ${object.metadata.name}`).toBe(S7.namespace);
      expect(object.apiVersion).toMatch(/\/v1beta2$/);
    }
  });
});

// The captures of a Cluster with a KamajiControlPlane (SPEC-0028, P1 to P8): what the first of their pull requests
// brings, with no set in the repository yet.
describe("the files of the captures of Kamaji", () => {
  it("are each taken from the official source of its project, at the versions of the pins (SPEC-0028, P3)", () => {
    const { pins } = readPins(root);
    const chart = "charts/kamaji/Chart.lock";

    expect(kamajiProviderAsset(pins, "/cache", "control-plane-components.yaml")).toEqual({
      name: `control-plane-components.yaml of the Kamaji control plane provider ${pins.kamajiProvider.version}`,
      url: `https://github.com/clastix/cluster-api-control-plane-provider-kamaji/releases/download/${pins.kamajiProvider.version}/control-plane-components.yaml`,
      file: join(
        "/cache",
        "cluster-api-control-plane-provider-kamaji",
        pins.kamajiProvider.version,
        "control-plane-components.yaml",
      ),
      digest: pins.kamajiProvider.assets["control-plane-components.yaml"],
      executable: false,
    });
    expect(kamajiChartFile(pins, "/cache", chart)).toMatchObject({
      url: `https://raw.githubusercontent.com/clastix/kamaji/${pins.kamaji.commit}/${chart}`,
      file: join("/cache", "kamaji", pins.kamaji.commit, chart),
      digest: pins.kamaji.chart[chart],
    });
    expect(() => kamajiChartFile(pins, "/cache", "charts/kamaji/values.sample.yml")).toThrow(
      /is not a file of the chart of Kamaji that the pins hold/,
    );
    expect(kamajiEtcdChart(pins, "/cache").url).toBe(
      `https://clastix.github.io/charts/kamaji-etcd-${pins.kamajiEtcd.version}.tgz`,
    );
    expect(metallbManifest(pins, "/cache").url).toBe(
      `https://raw.githubusercontent.com/metallb/metallb/${pins.metallb.version}/config/manifests/metallb-native.yaml`,
    );
    expect(helmArchive(pins, "/cache").url).toBe(`https://get.helm.sh/helm-${pins.helm.version}-linux-amd64.tar.gz`);
    // The releases that SPEC-0028 read, and the version of kamaji-etcd that the Chart.lock of Kamaji names.
    expect([pins.kamajiProvider.version, pins.kamaji.version, pins.kamajiEtcd.version]).toEqual([
      "v0.22.0",
      "26.9.3-edge",
      "0.15.0",
    ]);
  });

  it("refuses the archive of kamaji-etcd that helm dependency build downloads, before the install, when it is not the one of its pin (SPEC-0028, P3)", () => {
    const archive = Buffer.from("the archive of kamaji-etcd\n");
    const pinned = { ...kamajiEtcdChart(readPins(root).pins, "/cache"), digest: sha256(archive) };
    const name = pinned.file.split("/").pop() as string;

    expect(() => assertChartDependencies(new Map([[name, archive]]), pinned)).not.toThrow();
    expect(() =>
      assertChartDependencies(new Map([[name, Buffer.from("the archive of kamaji-etcd, changed\n")]]), pinned),
    ).toThrow(/the chart kamaji-etcd 0\.15\.0 has the SHA-256 [0-9a-f]{64}, and the pin is/);
    expect(() =>
      assertChartDependencies(
        new Map([
          [name, archive],
          ["kamaji-etcd-0.18.1.tgz", archive],
        ]),
        pinned,
      ),
    ).toThrow(/left kamaji-etcd-0\.15\.0\.tgz, kamaji-etcd-0\.18\.1\.tgz in the folder charts/);
    expect(() => assertChartDependencies(new Map(), pinned)).toThrow(/left nothing in the folder charts/);
  });
});

describe("the cluster of the captures of Kamaji", () => {
  it("runs on Linux on amd64 alone, and refuses any other system or processor by its name (SPEC-0028, P2)", () => {
    expect(() => assertCapturesHost("linux", "x64")).not.toThrow();
    for (const [platform, arch] of [
      ["linux", "arm64"],
      ["darwin", "arm64"],
      ["darwin", "x64"],
      ["win32", "x64"],
    ]) {
      expect(() => assertCapturesHost(platform, arch)).toThrow(`not on ${platform} ${arch}`);
    }
  });

  it("gives the host the value of nf_conntrack_max that kube-proxy computes, when it has another one (SPEC-0028, P3)", () => {
    // 32768 for each processor, and 131072 at least.
    expect([1, 4, 16].map(conntrackMax)).toEqual([131_072, 131_072, 524_288]);
    expect(conntrackSetting(524_288, 16)).toBeUndefined();
    expect(conntrackSetting(262_144, 16)).toBe("net.netfilter.nf_conntrack_max=524288");
    // kube-proxy writes it whenever it differs, a higher value too.
    expect(conntrackSetting(1_048_576, 16)).toBe("net.netfilter.nf_conntrack_max=524288");
    expect(conntrackSetting(undefined, 2)).toBe("net.netfilter.nf_conntrack_max=131072");
  });

  it("takes the one address of its pool of MetalLB near the end of the network of kind (SPEC-0028, P3, P4)", () => {
    expect(poolAddress("172.19.0.0/16")).toBe("172.19.255.200");
    expect(poolAddress("172.18.5.0/16")).toBe("172.18.255.200");
    expect(poolAddress("10.89.0.0/24")).toBe("10.89.0.200");
    for (const subnet of ["fc00:f853:ccd:e793::/64", "172.19.0.0/25", "300.19.0.0/16", "172.19.0.0"]) {
      expect(() => poolAddress(subnet), subnet).toThrow(/is not an IPv4 subnet of a \/24 or larger/);
    }

    const [pool, advertisement] = JSON.parse(metallbPool("172.19.255.200")).items;

    expect(pool.spec).toEqual({ addresses: ["172.19.255.200/32"] });
    expect(advertisement.spec).toEqual({ ipAddressPools: [pool.metadata.name] });
  });

  it("installs the Kamaji control plane provider from the local repository, under the label that clusterctl gives it (SPEC-0028, P3)", () => {
    const configuration = (kamaji?: string) =>
      JSON.parse(
        clusterctlConfiguration("/repository", "/overrides", {
          clusterApi: "v1.14.4",
          certManager: "v1.21.3",
          ...(kamaji ? { kamaji } : {}),
        }),
      ).providers as { name: string; type: string; url: string }[];

    expect(configuration().map((provider) => provider.name)).toEqual(["cluster-api", "kubeadm", "kubeadm", "docker"]);
    expect(configuration("v0.22.0").at(-1)).toEqual({
      name: "kamaji",
      type: "ControlPlaneProvider",
      url: "/repository/control-plane-kamaji/v0.22.0/control-plane-components.yaml",
    });
    expect(KAMAJI_PROVIDER.label).toBe("control-plane-kamaji");
  });

  const provider = (type: string, providerName: string, version: string): InventoryProvider => ({
    metadata: { namespace: "kamaji-system" },
    type,
    providerName,
    version,
  });
  const atThePins = [
    provider("CoreProvider", "cluster-api", "v1.14.4"),
    provider("BootstrapProvider", "kubeadm", "v1.14.4"),
    provider("ControlPlaneProvider", "kubeadm", "v1.14.4"),
    provider("InfrastructureProvider", "docker", "v1.14.4"),
    provider("ControlPlaneProvider", "kamaji", "v0.22.0"),
  ];
  const versions = { clusterApi: "v1.14.4", kamaji: "v0.22.0" };

  it("runs the providers of the pins and the Kamaji control plane provider at its own, and refuses one missing, one at another release and one more (SPEC-0028, P3)", () => {
    expect(kamajiProvidersAgainstPins(atThePins, versions)).toEqual({ missing: [], other: [] });
    expect(kamajiProvidersAgainstPins(atThePins.slice(0, 4), versions).missing).toEqual([
      { type: "ControlPlaneProvider", name: "kamaji", version: "v0.22.0" },
    ]);
    expect(
      kamajiProvidersAgainstPins(
        [...atThePins.slice(0, 4), provider("ControlPlaneProvider", "kamaji", "v0.21.0")],
        versions,
      ).other,
    ).toEqual(["ControlPlaneProvider kamaji is installed at v0.21.0, and the pins say v0.22.0"]);
    expect(
      kamajiProvidersAgainstPins([...atThePins, provider("InfrastructureProvider", "aws", "v1.14.4")], versions).other,
    ).toEqual(["InfrastructureProvider aws is installed, and the cluster of the captures runs no such provider"]);
  });

  it("starts the Kamaji control plane provider again before the captures, and refuses a cluster where it finds no Deployment of it (SPEC-0028, P5)", () => {
    expect(providerDeployments("deployment.apps/capi-kamaji-controller-manager\n")).toEqual([
      "deployment.apps/capi-kamaji-controller-manager",
    ]);
    expect(() => providerDeployments("")).toThrow(
      "The cluster of the captures has no Deployment of the Kamaji control plane provider with the label cluster.x-k8s.io/provider=control-plane-kamaji",
    );
  });
});

describe("nf_conntrack_max of the host of the cluster of the captures", () => {
  const RECORD = "/state/freelens-capi-kamaji/conntrack";

  // The host as the scripts reach it: its value, `sudo -n sysctl -w`, which sets it unless `sudo` is false, and the
  // record of the value that it had, each step that changes something recorded in `done`.
  function host(value: number | undefined, options: { sudo?: boolean; record?: string } = {}) {
    const done: string[] = [];
    let record = options.record;
    const operations: ConntrackHost = {
      read: () => value,
      write: (setting) => {
        done.push(`sudo -n sysctl -w ${setting}`);
        if (options.sudo === false) return false;
        value = Number(setting.split("=")[1]);
        return true;
      },
      recorded: () => record,
      record: (recorded) => {
        done.push(`record ${recorded}`);
        record = `${recorded}\n`;
      },
      forget: () => {
        done.push("forget");
        record = undefined;
      },
      recordFile: RECORD,
      log: () => undefined,
    };

    return { operations, done, record: () => record };
  }

  it("records the value that the host had once it has set the new one, the first time alone (SPEC-0028, P3)", () => {
    const first = host(262_144);

    raiseConntrackMax(first.operations, 16);
    expect(first.done).toEqual(["sudo -n sysctl -w net.netfilter.nf_conntrack_max=524288", "record 262144"]);

    // Set again over a record of a change before it: the record keeps the value from before the first change.
    const again = host(262_144, { record: "131072\n" });

    raiseConntrackMax(again.operations, 16);
    expect(again.done).toEqual(["sudo -n sysctl -w net.netfilter.nf_conntrack_max=524288"]);
    expect(again.record()).toBe("131072\n");

    const already = host(524_288);

    raiseConntrackMax(already.operations, 16);
    expect(already.done).toEqual([]);

    // A value that cannot be read is set, and nothing records it.
    const unread = host(undefined);

    raiseConntrackMax(unread.operations, 2);
    expect(unread.done).toEqual(["sudo -n sysctl -w net.netfilter.nf_conntrack_max=131072"]);
  });

  it("leaves no record when it cannot set the value, and names the command that sets it", () => {
    const refused = host(262_144, { sudo: false });

    expect(() => raiseConntrackMax(refused.operations, 16)).toThrow(
      "set it with sudo sysctl -w net.netfilter.nf_conntrack_max=524288, then run this command again. The host has 262144 now",
    );
    expect(refused.done).toEqual(["sudo -n sysctl -w net.netfilter.nf_conntrack_max=524288"]);
    expect(refused.record()).toBeUndefined();
  });

  it("gives the value back and forgets the record, with no sudo when the host holds that value already (SPEC-0028, P2)", () => {
    const changed = host(524_288, { record: "262144\n" });

    restoreConntrackMax(changed.operations);
    expect(changed.done).toEqual(["sudo -n sysctl -w net.netfilter.nf_conntrack_max=262144", "forget"]);

    // After a reboot, or once it was given back by hand: no sudo, which could not run here.
    const back = host(262_144, { record: "262144\n", sudo: false });

    restoreConntrackMax(back.operations);
    expect(back.done).toEqual(["forget"]);

    const none = host(524_288);

    restoreConntrackMax(none.operations);
    expect(none.done).toEqual([]);
  });

  it("keeps the record when it cannot give the value back, and names the command that gives it back", () => {
    const refused = host(524_288, { record: "262144\n", sudo: false });

    expect(() => restoreConntrackMax(refused.operations)).toThrow(
      "give it back with sudo sysctl -w net.netfilter.nf_conntrack_max=262144, then run pnpm e2e:cluster:down again",
    );
    expect(refused.record()).toBe("262144\n");

    // A record that holds no value, empty too, which a number would read as 0.
    for (const record of ["NaN\n", "", "\n"]) {
      const broken = host(524_288, { record });

      expect(() => restoreConntrackMax(broken.operations), JSON.stringify(record)).toThrow(
        `${RECORD} does not hold a value of net.netfilter.nf_conntrack_max`,
      );
      expect(broken.done).toEqual([]);
      expect(broken.record()).toBe(record);
    }
  });
});

describe("down with the cluster of the captures of Kamaji", () => {
  const tierOf = (name: string): Tier => ({
    name,
    context: `kind-${name}`,
    folder: `/state/${name}`,
    kubeconfig: `/state/${name}/kubeconfig`,
    record: `/state/${name}/node`,
    dockerSocket: false,
    resources: FIXTURE_RESOURCES,
  });
  const management = tierOf("freelens-capi-management");
  const definitions = tierOf("freelens-capi-definitions");
  const captures: CapturesTier = {
    tier: tierOf(KAMAJI_CLUSTER),
    workloads: [{ name: "freelens-capi-kamaji-healthy" }, { name: ADDRESS_HELPER }],
  };

  // The system that `down` acts on, with the cluster of the captures and the containers of its workload clusters: Docker
  // or kind failing when `failing` says so, and the settings of the host not given back when `restoring` is an error.
  function system(records: Record<string, string>, options: { restoring?: Error; failing?: "docker" | "list" } = {}) {
    const { restoring, failing } = options;
    const done: string[] = [];
    let clusters = [KAMAJI_CLUSTER, "freelens-capi-definitions"];
    const containers: Record<string, string[]> = {
      "freelens-capi-kamaji-healthy": ["k1", "k2"],
      [ADDRESS_HELPER]: ["h1"],
    };
    const operations: DownOperations = {
      localDocker: () => {
        if (failing === "docker") throw new Error("DOCKER_HOST names another Docker than the local one");
      },
      kindClusters: () => {
        if (failing === "list") throw new Error("kind cannot reach Docker");
        return [...clusters];
      },
      nodeId: (target) => ({ [KAMAJI_CLUSTER]: "k0", "freelens-capi-definitions": "d1" })[target.name],
      recordedNode: (target) => records[target.name],
      deleteCluster: (target) => {
        done.push(`delete ${target.name}`);
        clusters = clusters.filter((name) => name !== target.name);
      },
      workloadContainers: (workload) => containers[workload.name] ?? [],
      removeContainers: (ids) => {
        done.push(`remove ${ids.join(" ")}`);
        for (const name of Object.keys(containers))
          containers[name] = containers[name].filter((id) => !ids.includes(id));
      },
      forget: (target) => done.push(`forget ${target.name}`),
      restoreSettings: (target) => {
        if (restoring) throw restoring;
        done.push(`restore ${target.name}`);
      },
      log: () => undefined,
    };

    return { operations, done };
  }

  it("deletes the cluster of the captures and the containers of its workload clusters, the helper among them, and gives the host its setting back (SPEC-0028, P2)", () => {
    const { operations, done } = system({ [KAMAJI_CLUSTER]: "k0", "freelens-capi-definitions": "d1" });

    takeDown(operations, management, definitions, [], captures);
    expect(done).toEqual([
      `delete ${KAMAJI_CLUSTER}`,
      "delete freelens-capi-definitions",
      "remove k1 k2",
      "remove h1",
      `restore ${KAMAJI_CLUSTER}`,
      "forget freelens-capi-management",
      `forget ${KAMAJI_CLUSTER}`,
      "forget freelens-capi-definitions",
    ]);
  });

  it("leaves in place the cluster of the captures and its containers when this state folder did not record it, and keeps the state", () => {
    const { operations, done } = system({ "freelens-capi-definitions": "d1" });

    expect(() => takeDown(operations, management, definitions, [], captures)).toThrow(
      /deleting the kind cluster freelens-capi-kamaji: it is not the kind cluster that the scripts created[^]*deleting the containers of freelens-capi-kamaji-healthy: this state folder has no record of the cluster of the captures/,
    );
    expect(done).toEqual(["delete freelens-capi-definitions", `restore ${KAMAJI_CLUSTER}`]);
  });

  it("keeps the state when the setting of the host cannot be given back", () => {
    const { operations, done } = system(
      { [KAMAJI_CLUSTER]: "k0", "freelens-capi-definitions": "d1" },
      { restoring: new Error("sudo -n sysctl failed") },
    );

    expect(() => takeDown(operations, management, definitions, [], captures)).toThrow(
      /giving back the settings of the host of freelens-capi-kamaji: sudo -n sysctl failed/,
    );
    expect(done.filter((step) => step.startsWith("forget"))).toEqual([]);
  });

  it.each([
    [
      "Docker is not the local one",
      "docker",
      "Docker is not the local one, or does not answer, and nothing was deleted: DOCKER_HOST names another Docker than the local one",
    ],
    [
      "the kind clusters cannot be listed",
      "list",
      "The kind clusters could not be listed, and nothing was deleted: kind cannot reach Docker",
    ],
  ] as const)(
    "gives the host its setting back, and deletes nothing, when %s (SPEC-0028, P2)",
    (_case, failing, error) => {
      const records = { [KAMAJI_CLUSTER]: "k0", "freelens-capi-definitions": "d1" };
      const stopped = system(records, { failing });

      expect(() => takeDown(stopped.operations, management, definitions, [], captures)).toThrow(error);
      expect(stopped.done).toEqual([`restore ${KAMAJI_CLUSTER}`]);

      // Neither given back: both said, the state kept.
      const refused = system(records, { failing, restoring: new Error("sudo -n sysctl failed") });

      expect(() => takeDown(refused.operations, management, definitions, [], captures)).toThrow(
        `${error}; giving back the settings of the host of ${KAMAJI_CLUSTER}: sudo -n sysctl failed`,
      );
      expect(refused.done).toEqual([]);
    },
  );

  it("knows the workload clusters of every Kamaji state and of the helper, apart from those of the real project", () => {
    expect(KAMAJI_WORKLOADS.map((workload) => workload.name)).toEqual([
      ...KAMAJI_STATES.map((state) => state.namespace),
      ADDRESS_HELPER,
    ]);
    expect(DOWN_WORKLOADS.map((workload) => workload.name).filter((name) => name.includes("kamaji"))).toEqual([]);
  });
});

describe("the command line of the captures of Kamaji", () => {
  it("takes the Kamaji states with capture-kamaji alone, named or all (SPEC-0028, P7)", () => {
    expect(parseCommand(["capture-kamaji", "all"])).toEqual({
      name: "capture-kamaji",
      states: [],
      kamajiStates: KAMAJI_STATES,
    });
    expect(
      parseCommand(["capture-kamaji", "kamaji-paused", "kamaji-healthy"]).kamajiStates.map((state) => state.name),
    ).toEqual(["kamaji-paused", "kamaji-healthy"]);
    expect(() => parseCommand(["capture-kamaji"])).toThrow(/capture-kamaji takes the states of the fixtures/);
    expect(() => parseCommand(["capture-kamaji", "healthy"])).toThrow(
      /healthy is not a state of the captures of Kamaji/,
    );
  });

  it("leaves the Kamaji states out of capture all, which says so, and gives them to every other command of the fixtures, since their sets are in the repository (SPEC-0028, P7)", () => {
    const kamaji = KAMAJI_STATES.map((state) => state.name);
    const named = (argv: string[]) =>
      parseCommand(argv)
        .states.map((state) => state.name)
        .filter((name) => kamaji.includes(name));

    expect(named(["capture", "all"])).toEqual([]);
    for (const name of kamaji) expect(CAPTURE_LEAVES_OUT).toContain(name);
    expect(CAPTURE_LEAVES_OUT).toContain("pnpm e2e:fixtures:capture:kamaji");
    expect(() => parseCommand(["capture", "kamaji-healthy"])).toThrow(
      /^kamaji-healthy is a state of the captures of Kamaji, which pnpm e2e:fixtures:capture:kamaji alone captures$/,
    );
    for (const argv of [["fixtures-up", "all"], ["fixtures-check"], ["fixtures-down", "all"]]) {
      expect(named(argv)).toEqual(kamaji);
    }
    expect(parseCommand(["fixtures-up", "kamaji-healthy", "healthy"]).states.map((state) => state.name)).toEqual([
      "kamaji-healthy",
      "healthy",
    ]);
    expect(statesOf(["all"]).filter(isKamajiState)).toEqual(KAMAJI_STATES);
    // A state of PENDING_SETS joins them once its set is in the repository.
    expect(SET_STATES).toEqual(
      [...FIXTURE_STATES, ...KAMAJI_STATES].filter((state) => !PENDING_SETS.includes(state.name)),
    );
    expect(new Set(SET_STATES.map((state) => state.namespace)).size).toBe(SET_STATES.length);
  });
});

describe("the kinds that the scripts read in a namespace", () => {
  it("are those that a capture reads each kind cluster of the scripts with, never those of another one (SPEC-0028, P6)", () => {
    expect(TIERS.map((tier) => tier.name)).toEqual(Object.keys(TIER_RESOURCES));
    for (const tier of TIERS) expect(namespaceReader(tier).resources, tier.name).toEqual(TIER_RESOURCES[tier.name]);
  });

  it("hold no kind Docker* of the development provider, which Cluster API v1.15 no longer has", () => {
    expect(FIXTURE_RESOURCES.filter((resource) => resource.startsWith("dev")).length).toBeGreaterThan(0);
    expect(FIXTURE_RESOURCES.filter((resource) => resource.startsWith("docker"))).toEqual([]);
  });

  it("are those of the cluster that a command reads, each kind cluster of the scripts with its own (SPEC-0028, P6)", () => {
    expect(TIER_RESOURCES).toEqual({
      "freelens-capi-definitions": [
        ...FIXTURE_RESOURCES,
        ...KAMAJI_RESOURCES,
        ...IPAM_POOL_RESOURCES,
        ...OPERATOR_RESOURCES,
      ],
      "freelens-capi-management": FIXTURE_RESOURCES,
      [KAMAJI_CLUSTER]: [...FIXTURE_RESOURCES, ...KAMAJI_RESOURCES],
      // The cluster with no definition of Cluster API holds no fixture, so no kind (SPEC-0006, P18).
      "freelens-capi-bare": [],
    });
  });

  it("name no Docker kind of the development provider, which v1.15 does not serve: one kubectl get that names it fails whole", () => {
    expect(FIXTURE_RESOURCES.filter((resource) => resource.startsWith("docker"))).toEqual([]);
  });

  it("name the kind of every object of the fixture sets, which a capture would leave out otherwise", () => {
    const resources = fixtureResourcesOn("definitions");
    const missing = SET_STATES.flatMap((state) => readFixtureSet(join(root, FIXTURES_FOLDER, state.name)))
      .filter(({ apiVersion, kind }) => {
        const [group, version] = apiVersion.split("/");

        return !["s", "es"].some((end) => resources.includes(`${kind.toLowerCase()}${end}.${version}.${group}`));
      })
      .map(({ apiVersion, kind }) => `${kind} of ${apiVersion}`);

    expect(missing).toEqual([]);
  });

  it("name the two kinds of Kamaji on the cluster of the captures and on the cluster of the definitions alone (SPEC-0028, P6)", () => {
    expect(fixtureResourcesOn("real project")).toEqual(FIXTURE_RESOURCES);
    expect(fixtureResourcesOn("captures")).toEqual([...FIXTURE_RESOURCES, ...KAMAJI_RESOURCES]);
    expect(fixtureResourcesOn("definitions")).toEqual(expect.arrayContaining([...KAMAJI_RESOURCES]));
    expect(KAMAJI_RESOURCES).toEqual([
      "kamajicontrolplanes.v1alpha2.controlplane.cluster.x-k8s.io",
      "tenantcontrolplanes.v1alpha1.kamaji.clastix.io",
    ]);
    // Never a Secret, a ConfigMap, a Deployment, a Service, a Pod or the DataStore.
    for (const resource of fixtureResourcesOn("captures")) {
      expect(resource).not.toMatch(/^(secrets|configmaps|deployments|services|pods|datastores)\./);
    }
  });

  it("name the two kinds of pool of the test environment on the cluster of the definitions alone (SPEC-0015, P15)", () => {
    expect(fixtureResourcesOn("definitions")).toEqual([
      ...FIXTURE_RESOURCES,
      ...KAMAJI_RESOURCES,
      "addresspools.v1alpha1.ipam.test-environment.freelens.app",
      "prefixpools.v1alpha1.ipam.test-environment.freelens.app",
      ...OPERATOR_RESOURCES,
    ]);
    for (const cluster of ["real project", "captures"] as const) {
      expect(fixtureResourcesOn(cluster).filter((resource) => resource.endsWith(IPAM_POOL_GROUP))).toEqual([]);
    }
  });

  it("name the seven kinds of the operator on the cluster of the definitions alone, each at its one version, as its definition gives them (SPEC-0016)", () => {
    expect(OPERATOR_RESOURCES).toEqual([
      "addonproviders.v1alpha2.operator.cluster.x-k8s.io",
      "bootstrapproviders.v1alpha2.operator.cluster.x-k8s.io",
      "controlplaneproviders.v1alpha2.operator.cluster.x-k8s.io",
      "coreproviders.v1alpha2.operator.cluster.x-k8s.io",
      "infrastructureproviders.v1alpha2.operator.cluster.x-k8s.io",
      "ipamproviders.v1alpha2.operator.cluster.x-k8s.io",
      "runtimeextensionproviders.v1alpha2.operator.cluster.x-k8s.io",
    ]);
    for (const cluster of ["real project", "captures"] as const) {
      expect(fixtureResourcesOn(cluster).filter((resource) => resource.endsWith(".operator.cluster.x-k8s.io"))).toEqual(
        [],
      );
    }
  });
});

describe("the definitions of Kamaji on the first tier", () => {
  it("are those of the release of the provider, with the label of the provider that clusterctl gives them, as they are otherwise (SPEC-0028, P8)", () => {
    const definition = (name: string, provider = "kamaji") =>
      [
        "apiVersion: apiextensions.k8s.io/v1",
        "kind: CustomResourceDefinition",
        "metadata:",
        "  annotations:",
        "    controller-gen.kubebuilder.io/version: v0.19.0",
        "  labels:",
        `    cluster.x-k8s.io/provider: ${provider}`,
        "    cluster.x-k8s.io/v1beta2: v1alpha2",
        `  name: ${name}`,
        "spec:",
        "  group: controlplane.cluster.x-k8s.io",
        "  names:",
        "    description: the label cluster.x-k8s.io/provider: kamaji, in a text",
        "",
      ].join("\n");
    const release = [
      "apiVersion: v1\nkind: Namespace\nmetadata:\n  labels:\n    cluster.x-k8s.io/provider: kamaji\n  name: kamaji-system\n",
      definition("kamajicontrolplanes.controlplane.cluster.x-k8s.io"),
      definition("kamajicontrolplanetemplates.controlplane.cluster.x-k8s.io"),
    ].join("---\n");

    expect(relabeledDefinitions(release, "control-plane-kamaji")).toEqual([
      definition("kamajicontrolplanes.controlplane.cluster.x-k8s.io", "control-plane-kamaji"),
      definition("kamajicontrolplanetemplates.controlplane.cluster.x-k8s.io", "control-plane-kamaji"),
    ]);
    expect(() =>
      relabeledDefinitions(definition("x.example.com").replace("    cluster.x-k8s.io/provider: kamaji\n", ""), "y"),
    ).toThrow(/The definition x\.example\.com does not have one label cluster\.x-k8s\.io\/provider in its metadata/);
  });
});

describe("the definitions that the cluster of the definitions gets", () => {
  const definition = (name: string, labels = "") =>
    `apiVersion: apiextensions.k8s.io/v1\nkind: CustomResourceDefinition\nmetadata:\n${labels}  name: ${name}\nspec: {}\n`;
  const kamaji = (provider: string) =>
    definition("kamaji.example.com", `  labels:\n    cluster.x-k8s.io/provider: ${provider}\n`);
  const sources = {
    releases: [
      { name: "core.yaml", text: `${definition("a.example.com")}---\n${definition("b.example.com")}` },
      { name: "operator.yaml", text: definition("c.example.com") },
    ],
    kamajiProvider: kamaji("kamaji"),
    kamajiChart: [{ name: "tenants.yaml", text: definition("d.example.com") }],
  };

  it("are those of the releases, those of Kamaji with the label of clusterctl, and the two kinds of pool (SPEC-0028, P8; SPEC-0015, P15)", () => {
    expect(definitionsToApply(sources)).toEqual([
      definition("a.example.com"),
      definition("b.example.com"),
      definition("c.example.com"),
      kamaji("control-plane-kamaji"),
      definition("d.example.com"),
      ...ipamPoolDefinitions(),
    ]);
  });

  it("are refused with a file of a release that has none, or one of the chart that has not one", () => {
    const none = "apiVersion: v1\nkind: Namespace\nmetadata:\n  name: x\n";
    const chart = (text: string) => ({ ...sources, kamajiChart: [{ name: "tenants.yaml", text }] });

    expect(() => definitionsToApply({ ...sources, releases: [{ name: "core.yaml", text: none }] })).toThrow(
      "core.yaml has no definition",
    );
    for (const text of [none, sources.releases[0].text]) {
      expect(() => definitionsToApply(chart(text))).toThrow(
        "tenants.yaml of the chart of Kamaji does not hold one definition",
      );
    }
  });
});

describe("the toggles of the Kamaji kinds on the first tier", () => {
  it("give a KamajiControlPlane the generation of a set whose Available observed the one before, as kamaji-version-refused will hold one, by spec.dataStoreSchema (SPEC-0028, P8)", () => {
    // Written as the set of kamaji-version-refused will hold it, which comes with the sets: the step that failed
    // observed the generation of the object, and Available the one before (K6).
    const captured: KubeObject = {
      apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
      kind: "KamajiControlPlane",
      metadata: { name: "workload", namespace: "workload", generation: 3 },
      spec: { replicas: 1, version: "v1.38.0" },
      status: {
        conditions: [
          { type: "TenantControlPlaneCreated", status: "False", reason: "Pending", observedGeneration: 3 },
          { type: "Available", status: "True", reason: "Available", observedGeneration: 2 },
        ],
      },
    };
    const fixture = cleanObject(captured, 0).object;

    expect(fixture.metadata.generation).toBe(2);

    const plan = applyPlan(fixture, 0);

    expect(plan.create.spec).toEqual({ replicas: 1, version: "v1.38.0", dataStoreSchema: "test-environment" });
    expect(plan.changes).toEqual([{ spec: { dataStoreSchema: null } }]);
    expect(applyPlan({ ...fixture, metadata: { ...fixture.metadata, generation: 3 } }, 0).changes).toEqual([
      { spec: { dataStoreSchema: "test-environment" } },
      { spec: { dataStoreSchema: null } },
    ]);
  });

  it("give a TenantControlPlane whose own status observed the generation before its own its generation, by spec.dataStoreOverrides (SPEC-0028, P8)", () => {
    const fixture: KubeObject = {
      apiVersion: "kamaji.clastix.io/v1alpha1",
      kind: "TenantControlPlane",
      metadata: { name: "workload", namespace: "workload", generation: 2 },
      spec: { dataStore: "default", kubernetes: { version: "v1.37.0" } },
      status: { observedGeneration: 1 },
    };
    const plan = applyPlan(fixture, 0);

    expect(plan.create.spec).toEqual({
      dataStore: "default",
      kubernetes: { version: "v1.37.0" },
      dataStoreOverrides: [],
    });
    expect(plan.changes).toEqual([{ spec: { dataStoreOverrides: null } }]);
    expect(fixture.spec).toEqual({ dataStore: "default", kubernetes: { version: "v1.37.0" } });
  });
});

describe("the toggles of the kinds of the operator on the first tier", () => {
  it.each([
    "AddonProvider",
    "BootstrapProvider",
    "ControlPlaneProvider",
    "CoreProvider",
    "InfrastructureProvider",
    "IPAMProvider",
    "RuntimeExtensionProvider",
  ])(
    "give a %s whose last pass failed the generation after the one that it observed, by spec.version, back at the version that it asks for (SPEC-0016)",
    (kind) => {
      const provider: KubeObject = {
        apiVersion: "operator.cluster.x-k8s.io/v1alpha2",
        kind,
        metadata: { name: "provider", namespace: "providers", generation: 2 },
        spec: { version: "v1.2.3" },
        status: { observedGeneration: 1 },
      };
      const unset: KubeObject = { ...provider, spec: {} };

      for (const [fixture, last] of [
        [provider, "v1.2.3"],
        [unset, null],
      ] as const) {
        const plan = applyPlan(fixture, 0);

        // The object is created with another value, and the one change gives it back.
        expect(plan.create.spec).not.toEqual(fixture.spec);
        expect(plan.changes).toEqual([{ spec: { version: last } }]);
      }
      expect(provider.spec).toEqual({ version: "v1.2.3" });
    },
  );
});

// A TenantControlPlane as the API server returns it, in a settled state, with the status that Kamaji writes; every
// name and checksum is made up.
function capturedTenant(generation = 2): KubeObject {
  return {
    apiVersion: "kamaji.clastix.io/v1alpha1",
    kind: "TenantControlPlane",
    metadata: {
      name: "workload",
      namespace: "workload",
      generation,
      finalizers: ["finalizer.kamaji.clastix.io", "finalizer.kamaji.clastix.io/soot"],
      ownerReferences: [
        {
          apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
          kind: "KamajiControlPlane",
          name: "workload",
          uid: "7d0c1b0a-1111-4222-8333-944455556666",
          controller: true,
          blockOwnerDeletion: true,
        },
      ],
    },
    spec: { dataStore: "default", kubernetes: { version: "v1.36.4" } },
    status: {
      observedGeneration: generation,
      certificates: {
        ca: {
          secretName: "workload-ca",
          checksum: "8e9c3a1f0b2d4c6e8a0b1c2d3e4f5a6b",
          lastUpdate: "2026-11-22T13:00:10Z",
        },
        apiServer: { secretName: "workload-api-server-certificate", checksum: "" },
      },
      kubeconfig: { admin: { secretName: "workload-admin-kubeconfig", checksum: "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d" } },
      kubeadmconfig: { configmapName: "workload-kubeadmconfig", checksum: "aabbccddeeff00112233445566778899" },
      kubernetesResources: {
        version: { status: "Ready", version: "v1.36.4" },
        // The status of the Deployment of the tenant, one generation above the TenantControlPlane (L27).
        deployment: {
          name: "workload",
          namespace: "workload",
          selector: "kamaji.clastix.io/name=workload",
          observedGeneration: generation + 1,
          replicas: 1,
          readyReplicas: 1,
          conditions: [{ type: "Available", status: "True", reason: "MinimumReplicasAvailable" }],
        },
        service: {
          name: "workload",
          namespace: "workload",
          port: 6443,
          conditions: [{ type: "LoadBalancerReady", status: "True", observedGeneration: 7 }],
        },
      },
    },
  };
}

describe("the cleaning of a TenantControlPlane", () => {
  it("gives every checksum of its status one fixed value, and keeps the names of its Secrets and ConfigMaps (SPEC-0028, P6)", () => {
    const { object } = cleanObject(capturedTenant(), 0);
    const status = object.status as Record<string, any>;

    expect(FIXTURE_CHECKSUM).toMatch(/^0{32}$/);
    expect(status.certificates.ca).toEqual({
      secretName: "workload-ca",
      checksum: FIXTURE_CHECKSUM,
      lastUpdate: "2026-11-22T13:00:10Z",
    });
    // An empty checksum is no checksum: none is given one.
    expect(status.certificates.apiServer).toEqual({ secretName: "workload-api-server-certificate", checksum: "" });
    expect(status.kubeconfig.admin).toEqual({ secretName: "workload-admin-kubeconfig", checksum: FIXTURE_CHECKSUM });
    expect(status.kubeadmconfig).toEqual({ configmapName: "workload-kubeadmconfig", checksum: FIXTURE_CHECKSUM });
    expect(JSON.stringify(object)).not.toMatch(/8e9c3a1f|1a2b3c4d|aabbccdd/);
    // Another kind keeps what it holds under that name.
    const machine = fixtureObject("Machine", "m", undefined, { status: { checksum: "8e9c3a1f" } });

    expect(cleanObject(machine, 0).object.status).toEqual({ checksum: "8e9c3a1f" });
  });

  it("reads its generation from its own status.observedGeneration alone, and keeps every other one of its status as captured, one above its generation too (SPEC-0028, P6)", () => {
    const settled = cleanObject(capturedTenant(4), 0).object;
    const status = settled.status as Record<string, any>;

    expect(settled.metadata.generation).toBeUndefined();
    expect(status.observedGeneration).toBe(1);
    expect(status.kubernetesResources.deployment.observedGeneration).toBe(5);
    expect(status.kubernetesResources.service.conditions[0].observedGeneration).toBe(7);

    // Its own status one behind, as in the first second of an upgrade (L27): the generation is kept as that distance.
    const behind = capturedTenant(4);

    (behind.status as Record<string, any>).observedGeneration = 3;

    const cleaned = cleanObject(behind, 0).object;

    expect(cleaned.metadata.generation).toBe(2);
    expect((cleaned.status as Record<string, any>).observedGeneration).toBe(1);
    expect((cleaned.status as Record<string, any>).kubernetesResources.deployment.observedGeneration).toBe(5);
    // Every other kind follows the rule of SPEC-0002: a status that observed a later generation is refused.
    expect(() =>
      cleanObject(
        { ...capturedTenant(4), kind: "KamajiControlPlane", apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2" },
        0,
      ),
    ).toThrow(/observed a generation after its own, 4/);
  });

  it("keeps the finalizers of Kamaji, and the owner of the tenant without its identifier", () => {
    const { object } = cleanObject(capturedTenant(), 0);

    expect(object.metadata.finalizers).toEqual(["finalizer.kamaji.clastix.io", "finalizer.kamaji.clastix.io/soot"]);
    expect(object.metadata.ownerReferences).toEqual([
      {
        apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
        kind: "KamajiControlPlane",
        name: "workload",
        controller: true,
        blockOwnerDeletion: true,
      },
    ]);
    expect(cleanObject(object, 0)).toEqual({ object, leftOut: [] });
  });
});

describe("the times of the probe of core inside its messages", () => {
  const capturedAt = "2026-11-22T13:05:00Z";
  const seconds = secondsBetween(capturedAt, CAPTURE_TIME);
  const failed = `${PROBE_TIME_WORDS[0]}2026-11-22T13:03:50Z`;
  const machineFailed = `${PROBE_TIME_WORDS[1]}2026-11-22T13:03:50Z`;
  const cluster = (): KubeObject =>
    fixtureObject("Cluster", "workload", undefined, {
      status: {
        conditions: [
          { type: "RemoteConnectionProbe", status: "False", reason: "ProbeFailed", message: failed },
          {
            type: "Available",
            status: "False",
            reason: "NotAvailable",
            message: `* RemoteConnectionProbe: ${failed}\n* ControlPlaneAvailable: NotAvailable`,
          },
        ],
      },
    });
  const machine = (): KubeObject =>
    fixtureObject("Machine", "workload-md-0-a", undefined, {
      status: {
        conditions: [
          { type: "NodeReady", status: "Unknown", reason: "ConnectionDown", message: machineFailed },
          { type: "NodeHealthy", status: "Unknown", reason: "ConnectionDown", message: machineFailed },
          { type: "Ready", status: "Unknown", reason: "ReadyUnknown", message: `* NodeHealthy: ${machineFailed}` },
        ],
      },
    });
  const messages = (object: KubeObject) =>
    (object.status?.conditions as { message: string }[]).map((item) => item.message);

  it("move as the time of a field, in a capture, each matched by its own words, those that repeat them included (SPEC-0028, P6)", () => {
    expect(messages(cleanObject(cluster(), seconds).object)).toEqual([
      `${PROBE_TIME_WORDS[0]}2025-12-31T23:58:50Z`,
      `* RemoteConnectionProbe: ${PROBE_TIME_WORDS[0]}2025-12-31T23:58:50Z\n* ControlPlaneAvailable: NotAvailable`,
    ]);
    expect(messages(cleanObject(machine(), seconds).object)).toEqual([
      `${PROBE_TIME_WORDS[1]}2025-12-31T23:58:50Z`,
      `${PROBE_TIME_WORDS[1]}2025-12-31T23:58:50Z`,
      `* NodeHealthy: ${PROBE_TIME_WORDS[1]}2025-12-31T23:58:50Z`,
    ]);
    expect(timesInsideText(cluster())).toEqual([]);
    expect(timesInsideText(machine())).toEqual([]);
  });

  it("move to the run on an apply, and back home on the read back, as the times of the fields", () => {
    const fixture = cleanObject(machine(), seconds).object;
    const plan = applyPlan(fixture, 3600);

    expect(messages({ ...fixture, status: plan.status })[0]).toBe(`${PROBE_TIME_WORDS[1]}2026-01-01T00:58:50Z`);
    expect(shiftTimes(shiftTimes(fixture, 12_345), -12_345)).toEqual(fixture);
  });

  it("leave every other time inside a text refused", () => {
    for (const text of [
      "since 2026-11-22T13:19:10Z",
      "Last probe at 2026-11-22T13:19:10Z",
      `${PROBE_TIME_WORDS[0]}2026-02-30T00:00:00Z`,
      `${failed}, and again at 2026-11-22T13:04:10Z`,
    ]) {
      expect(timesInsideText({ status: { conditions: [{ message: text }] } }), text).toEqual([
        ".status.conditions[0].message",
      ]);
    }
  });
});

describe("the time of the start of a drain inside the messages of core (SPEC-0008, P9)", () => {
  const started = "2025-12-31T23:59:48Z";
  const pods = [
    "* Pod default/web-5b7c9d6f48-q2m7x: deletionTimestamp set, but still not removed from the Node",
    "* Pod default/store-0: cannot evict pod as it would violate the pod's disruption budget. The disruption budget store needs 1 healthy pods and has 1 currently",
  ];
  const draining = (at: string) => [`${DRAIN_TIME_WORDS[0]}${at}):`, ...pods].join("\n");
  const machine = (): KubeObject =>
    fixtureObject("Machine", "workload-md-0-a", undefined, {
      metadata: {
        name: "workload-md-0-a",
        generation: 2,
        finalizers: ["machine.cluster.x-k8s.io"],
        deletionTimestamp: started,
      },
      status: {
        conditions: [
          { type: "Deleting", status: "True", reason: "DrainingNode", message: draining(started) },
          {
            type: "Ready",
            status: "False",
            reason: "NotReady",
            message: "* Deleting: Machine deletion in progress, stage: DrainingNode",
          },
        ],
        deletion: { nodeDrainStartTime: started },
        deprecated: {
          v1beta1: {
            conditions: [
              { type: "Ready", status: "False", reason: "Draining", severity: "Info", message: draining(started) },
              {
                type: "DrainingSucceeded",
                status: "False",
                reason: "Draining",
                severity: "Info",
                message: draining(started),
              },
            ],
          },
        },
        observedGeneration: 2,
      },
    });
  const messages = (status: unknown) => {
    const read = status as {
      conditions: { message: string }[];
      deprecated: { v1beta1: { conditions: { message: string }[] } };
    };

    return [...read.conditions, ...read.deprecated.v1beta1.conditions].map((item) => item.message);
  };

  it("moves with a shift as the time of the field that it repeats, in Deleting and in the deprecated conditions that repeat it", () => {
    const moved = shiftTimes(machine(), 3600);

    expect(moved.status?.deletion).toEqual({ nodeDrainStartTime: "2026-01-01T00:59:48Z" });
    expect(messages(moved.status)).toEqual([
      draining("2026-01-01T00:59:48Z"),
      "* Deleting: Machine deletion in progress, stage: DrainingNode",
      draining("2026-01-01T00:59:48Z"),
      draining("2026-01-01T00:59:48Z"),
    ]);
    expect(shiftTimes(moved, -3600)).toEqual(machine());
    expect(timesInsideText(machine())).toEqual([]);
  });

  it("leaves a time after any other words where it is, which is still a time inside a text", () => {
    for (const [text, shifted] of [
      [`Drain started at ${started}`],
      [`Drain not completed yet (started ${started}):`],
      [`Waiting for Node volumes to be detached (started at ${started})`],
      // A date that does not exist is no time, after the words of the drain either.
      [`${DRAIN_TIME_WORDS[0]}2026-02-30T00:00:00Z):`],
      // The time after the words of the drain moves, and the one after other words stays.
      [
        `${draining(started)}\n* Pod default/job-1: waiting since ${started}`,
        `${draining("2026-01-01T00:00:48Z")}\n* Pod default/job-1: waiting since ${started}`,
      ],
    ]) {
      const object = { status: { conditions: [{ message: text }] } };

      expect(timesInsideText(object), text).toEqual([".status.conditions[0].message"]);
      expect(shiftTimes(object, 60).status.conditions[0].message, text).toBe(shifted ?? text);
    }
  });

  it("gives the draining Machine of a set its apply: created with the finalizer of the scripts, deleted, its status with the start of its drain moved", () => {
    const plan = applyPlan(machine(), 3600);

    expect(plan.create.metadata).toEqual({
      name: "workload-md-0-a",
      namespace: "workload",
      finalizers: ["machine.cluster.x-k8s.io", FIXTURE_FINALIZER],
    });
    // The deletion is the one change that its generation, 2, counts.
    expect(plan).toMatchObject({ changes: [], deleting: true });
    expect(plan.status?.deletion).toEqual({ nodeDrainStartTime: "2026-01-01T00:59:48Z" });
    expect(messages(plan.status)[0]).toBe(draining("2026-01-01T00:59:48Z"));
  });

  it("is the one time inside a text of the set of the states of a Machine, on its draining Machine", () => {
    const objects = readFixtureSet(join(root, FIXTURES_FOLDER, "machine-states"));
    const holders = objects.filter((object) => JSON.stringify(object).includes(DRAIN_TIME_WORDS[0]));

    expect(holders.map((object) => `${object.kind} ${object.metadata.name}`)).toEqual([
      "Machine freelens-capi-machine-states-md-0-h6t4w-n8vkb-d7rjw",
    ]);

    const [draining] = holders;
    const deletion = draining.status?.deletion as { nodeDrainStartTime: string };
    const plan = applyPlan(draining, 86_400);

    expect(draining.metadata.generation).toBe(2);
    expect(JSON.stringify(draining.status).split(DRAIN_TIME_WORDS[0])).toHaveLength(4);
    expect(
      JSON.stringify(draining.status).split(`${DRAIN_TIME_WORDS[0]}${deletion.nodeDrainStartTime}):`),
    ).toHaveLength(4);
    expect(plan).toMatchObject({ changes: [], deleting: true });
    expect(plan.create.metadata.finalizers).toEqual(["machine.cluster.x-k8s.io", FIXTURE_FINALIZER]);
    expect(
      JSON.stringify(plan.status).split(`${DRAIN_TIME_WORDS[0]}${shiftTime(deletion.nodeDrainStartTime, 86_400)}):`),
    ).toHaveLength(4);
  });
});

describe("the time of a remediation inside the annotation of the Machine that replaced the remediated one (SPEC-0011, P16)", () => {
  const remediated = "workload-control-plane-x";
  const at = "2025-12-31T23:50:30Z";
  const annotation = (time: string) =>
    `{"machine":"${remediated}",${REMEDIATION_TIME_WORDS[0]}${time}","retryCount":0}`;
  const KEY = "controlplane.cluster.x-k8s.io/remediation-for";
  const machine = (): KubeObject =>
    fixtureObject("Machine", "workload-control-plane-y", undefined, {
      metadata: { name: "workload-control-plane-y", annotations: { [KEY]: annotation(at) } },
    });

  it("moves with a shift as the time of the field that the control plane repeats it in", () => {
    const moved = shiftTimes(machine(), 3600);

    expect(moved.metadata.annotations?.[KEY]).toBe(annotation("2026-01-01T00:50:30Z"));
    expect(JSON.parse(moved.metadata.annotations?.[KEY] as string)).toEqual({
      machine: remediated,
      timestamp: shiftTime(at, 3600),
      retryCount: 0,
    });
    expect(shiftTimes(moved, -3600)).toEqual(machine());
    expect(timesInsideText(machine())).toEqual([]);
  });

  it("leaves a time after any other words where it is, which is still a time inside a text", () => {
    for (const text of [
      `{"machine":"${remediated}","time":"${at}","retryCount":0}`,
      `{"machine":"${remediated}", "timestamp": "${at}"}`,
      // A date that does not exist is no time, after the words of a remediation either.
      `{${REMEDIATION_TIME_WORDS[0]}2026-02-30T00:00:00Z"}`,
    ]) {
      const object = { metadata: { annotations: { [KEY]: text } } };

      expect(timesInsideText(object), text).toEqual([`.metadata.annotations.${KEY}`]);
      expect(shiftTimes(object, 60).metadata.annotations[KEY], text).toBe(text);
    }
  });

  it("is the one time inside a text of the set of a control plane that defers a remediation, and moves with its last remediation", () => {
    const objects = readFixtureSet(join(root, FIXTURES_FOLDER, "control-plane-remediating"));
    // Every string of the set that holds the words, wherever it is.
    const strings = (value: unknown): string[] =>
      typeof value === "string"
        ? [value]
        : Array.isArray(value)
          ? value.flatMap(strings)
          : value !== null && typeof value === "object"
            ? Object.values(value).flatMap(strings)
            : [];
    const holders = objects.filter((object) =>
      strings(object).some((text) => text.includes(REMEDIATION_TIME_WORDS[0])),
    );

    expect(holders.map((object) => `${object.kind} ${object.metadata.name}`)).toEqual([
      "Machine freelens-capi-control-plane-remediating-r8m2q-v5j8k",
    ]);

    const [replacement] = holders;
    const controlPlane = objects.find((object) => object.kind === "KubeadmControlPlane") as KubeObject;
    const last = (controlPlane.status as { lastRemediation: { time: string } }).lastRemediation;
    const value = (object: KubeObject) => JSON.parse(object.metadata.annotations?.[KEY] as string).timestamp;

    expect(value(replacement)).toBe(last.time);
    expect(value(shiftTimes(replacement, 86_400))).toBe(shiftTime(last.time, 86_400));
    expect(
      (shiftTimes(controlPlane, 86_400).status as typeof controlPlane.status & { lastRemediation: { time: string } })
        .lastRemediation.time,
    ).toBe(shiftTime(last.time, 86_400));
  });
});

// What `clusterctl describe cluster` prints with its default flags, as clusterctl v1.14.4 pads its table
// (internal/util/tree/tree.go:70-81) and the probes saw it (SPEC-0028, L22): each column as wide as its widest cell
// with its padding, two spaces after a cell of a row and one after a title of the header, and the lines after the first
// of a message under it.
function describeOutput(rows: string[][]): string {
  const header = ["NAME", "REPLICAS", "AVAILABLE", "READY", "UP TO DATE", "STATUS", "REASON", "SINCE", "MESSAGE"];
  const widths = header.map((title, index) =>
    Math.max(title.length + 1, ...rows.map((row) => (row[index] ?? "").split("\n")[0].length + 2)),
  );
  const message = widths.slice(0, -1).reduce((offset, width) => offset + width, 0);

  return [header, ...rows]
    .flatMap((row) => [
      row
        .map((cell, index) => (index < header.length - 1 ? cell.padEnd(widths[index]) : cell.split("\n")[0]))
        .join("")
        .trimEnd(),
      ...(row[8] ?? "")
        .split("\n")
        .slice(1)
        .map((line) => `${"\u2502".padEnd(message)}${line}`),
    ])
    .join("\n");
}

// What `clusterctl describe cluster` printed for kamaji-provisioning (SPEC-0028, L22), each line as it was, the names
// of its Cluster swapped for others of the same length.
const DESCRIBED_AS_PRINTED = [
  "NAME                                       REPLICAS AVAILABLE READY UP TO DATE STATUS REASON        SINCE MESSAGE",
  "Cluster kamaji/demo                        0/1                                 False  NotAvailable  2s    * RemoteConnectionProbe: Remote connection not established yet",
  "\u2502                                                                                                         * InfrastructureReady: DevCluster status.initialization.provisioned is false",
  "\u2502                                                                                                         * ControlPlaneAvailable: KamajiControlPlane status.initialization.controlPlaneInitialized is false",
  "\u251c\u2500DevCluster kamaji/demo",
  "\u2514\u2500KamajiControlPlane kamaji/demo, v1.36.4",
].join("\n");

// Of a Cluster of Kamaji, with names and ages of no run in particular: a cell can be empty, a message can take several
// lines, and a deleting object has `!! DELETED !!` before its name.
const DESCRIBED = {
  healthy: describeOutput([
    ["Cluster workload/workload", "2/2", "2", "2", "2", "True", "Available", "1s", ""],
    ["\u251c\u2500DevCluster workload/workload", "", "", "", "", "True", "Ready", "32s", ""],
    ["\u251c\u2500KamajiControlPlane workload/workload, v1.36.4", "1/1", "1", "1", "1", "True", "Available", "12s", ""],
    ["\u2514\u2500Workers", "", "", "", "", "", "", "", ""],
  ]),
  provisioning: describeOutput([
    [
      "Cluster workload/workload",
      "0/1",
      "",
      "",
      "",
      "False",
      "NotAvailable",
      "2s",
      "* RemoteConnectionProbe: Remote connection not established yet\n* ControlPlaneAvailable: KamajiControlPlane status.initialization.controlPlaneInitialized is false",
    ],
    ["\u251c\u2500DevCluster workload/workload", "", "", "", "", "", "", "", ""],
    ["\u2514\u2500KamajiControlPlane workload/workload, v1.36.4", "", "", "", "", "", "", "", ""],
  ]),
  deleting: describeOutput([
    [
      "!! DELETED !! Cluster workload/workload",
      "1/1",
      "1",
      "1",
      "1",
      "False",
      "NotAvailable",
      "1s",
      "* Deleting: Waiting for KamajiControlPlane to be deleted",
    ],
    [
      "\u251c\u2500!! DELETED !! KamajiControlPlane workload/workload, v1.37.0",
      "1/1",
      "1",
      "1",
      "1",
      "True",
      "Available",
      "21s",
      "",
    ],
    ["\u2514\u2500DevCluster workload/workload", "", "", "", "", "True", "Ready", "4m5s", ""],
  ]),
};

describe("the row of clusterctl describe cluster that the README of a Kamaji set keeps", () => {
  it("reads each cell by the column that the header names, a cell that clusterctl leaves empty kept empty (SPEC-0028, P6)", () => {
    expect(describedClusterRow(DESCRIBED.healthy, "workload", "workload")).toEqual({
      REPLICAS: "2/2",
      AVAILABLE: "2",
      READY: "2",
      "UP TO DATE": "2",
      STATUS: "True",
      REASON: "Available",
    });
    expect(describedClusterRow(DESCRIBED.provisioning, "workload", "workload")).toEqual({
      REPLICAS: "0/1",
      AVAILABLE: "",
      READY: "",
      "UP TO DATE": "",
      STATUS: "False",
      REASON: "NotAvailable",
    });
  });

  it("reads an output as clusterctl prints it, which the outputs that the cases write are printed as", () => {
    expect(describedClusterRow(DESCRIBED_AS_PRINTED, "kamaji", "demo")).toEqual({
      REPLICAS: "0/1",
      AVAILABLE: "",
      READY: "",
      "UP TO DATE": "",
      STATUS: "False",
      REASON: "NotAvailable",
    });
    expect(
      describeOutput([
        [
          "Cluster kamaji/demo",
          "0/1",
          "",
          "",
          "",
          "False",
          "NotAvailable",
          "2s",
          [
            "* RemoteConnectionProbe: Remote connection not established yet",
            "* InfrastructureReady: DevCluster status.initialization.provisioned is false",
            "* ControlPlaneAvailable: KamajiControlPlane status.initialization.controlPlaneInitialized is false",
          ].join("\n"),
        ],
        ["\u251c\u2500DevCluster kamaji/demo", "", "", "", "", "", "", "", ""],
        ["\u2514\u2500KamajiControlPlane kamaji/demo, v1.36.4", "", "", "", "", "", "", "", ""],
      ]),
    ).toBe(DESCRIBED_AS_PRINTED);
  });

  it("finds the row of a deleting Cluster by its name after !! DELETED !!", () => {
    expect(describedClusterRow(DESCRIBED.deleting, "workload", "workload")).toEqual({
      REPLICAS: "1/1",
      AVAILABLE: "1",
      READY: "1",
      "UP TO DATE": "1",
      STATUS: "False",
      REASON: "NotAvailable",
    });
  });

  it("refuses an output with no row of the Cluster, or with no header that names every column", () => {
    expect(() => describedClusterRow(DESCRIBED.healthy, "workload", "other")).toThrow(
      /printed no row of the Cluster workload\/other/,
    );
    expect(() =>
      describedClusterRow(DESCRIBED.healthy.replace("UP TO DATE", "UP-TO-DATE"), "workload", "workload"),
    ).toThrow(/has no column UP TO DATE/);
    expect(() =>
      describedClusterRow(DESCRIBED.healthy.split("\n").slice(1).join("\n"), "workload", "workload"),
    ).toThrow(/printed no header/);
  });
});

describe("the README of a Kamaji set", () => {
  const state = KAMAJI_STATES.find((item) => item.name === "kamaji-healthy") as KamajiState;
  const versions = {
    clusterApi: "v1.14.4",
    provider: "v0.22.0",
    kamaji: "26.9.3-edge",
    tenant: "v1.36.4",
    upgradeTo: "v1.37.0",
    refused: "v1.38.0",
  };
  const objects = [
    fixtureObject("Cluster", state.namespace, undefined, {
      metadata: { name: state.namespace, namespace: state.namespace },
    }),
    {
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      kind: "DevCluster",
      metadata: { name: state.namespace, namespace: state.namespace },
      spec: { controlPlaneEndpoint: { host: "172.18.255.200", port: 6443 } },
    },
  ];
  const files = new Map([
    ["cluster.yaml", "kind: Cluster\n"],
    ["devcluster.yaml", "kind: DevCluster\n"],
  ]);
  const row = describedClusterRow(DESCRIBED.provisioning, "workload", "workload");
  const run = "https://github.com/freelensapp/freelens-capi-extension/actions/runs/1/attempts/1";

  it("says the versions, the endpoint, the run, the six cells of the row of clusterctl and the SHA-256 of each file (SPEC-0028, P6)", () => {
    const readme = kamajiReadme(state, objects, [], { versions, run, row, files });
    // The paragraphs, which the README writes in lines of 80 columns, each on one line.
    const text = readme.replace(/\n(?!\n|- )/g, " ");

    for (const version of Object.values(versions).filter((value) => value !== "v1.37.0" && value !== "v1.38.0")) {
      expect(text).toContain(`\`${version}\``);
    }
    expect(text).toContain("`172.18.255.200:6443`");
    expect(text).toContain(`Captured by the run ${run}`);
    expect(text).toContain(`offset from the moment of the capture, from \`${CAPTURE_TIME}\`,`);
    expect(readme).toContain(
      "- REPLICAS: `0/1`\n- AVAILABLE: empty\n- READY: empty\n- UP TO DATE: empty\n- STATUS: `False`\n- REASON: `NotAvailable`",
    );
    expect(readme).toContain(`- \`cluster.yaml\`: \`${sha256(Buffer.from("kind: Cluster\n"))}\``);
    expect(readme).toContain(`- \`devcluster.yaml\`: \`${sha256(Buffer.from("kind: DevCluster\n"))}\``);
    expect(readme).toMatch(/^# A Cluster of Kamaji, healthy\n\n/);
    expect(readme).not.toMatch(/SINCE `|MESSAGE: /);
    expect(readmeRecords(readme)).toEqual({
      row,
      digests: new Map([...files].map(([file, text]) => [file, sha256(Buffer.from(text))])),
    });
    expect(kamajiReadme(state, objects, [], { versions, run: undefined, row, files })).toContain(
      "Captured on a workstation",
    );
  });

  it("is recorded in the log with every file of its set, as the capture wrote them (SPEC-0028, P7)", () => {
    const written = new Map([
      ["cluster.yaml", "kind: Cluster\n"],
      ["README.md", "# A Cluster of Kamaji, healthy\n"],
    ]);

    expect(digestLines(state, written)).toEqual([
      `${sha256(Buffer.from("kind: Cluster\n"))}  integration/fixtures/kamaji-healthy/cluster.yaml`,
      `${sha256(Buffer.from("# A Cluster of Kamaji, healthy\n"))}  integration/fixtures/kamaji-healthy/README.md`,
    ]);
  });
});

// A condition of an object of the states of Kamaji.
function kamajiCondition(type: string, status: string, reason?: string, message?: string) {
  return { type, status, ...(reason ? { reason } : {}), ...(message ? { message } : {}) };
}

interface KamajiReading {
  version: string;
  kcp?: { spec?: Record<string, unknown>; status?: Record<string, unknown>; conditions?: object[]; deleting?: boolean };
  tenant?: { state?: string; deployment?: Record<string, unknown> } | false;
  cluster?: { conditions?: object[]; controlPlane?: Record<string, unknown>; deleting?: boolean };
  machine?: { conditions: object[] } | false;
  // The conditions that sum up a worker Machine, on its MachineSet and its MachineDeployment.
  summary?: string;
}

// The objects of a namespace of the cluster of the captures as one reading gives them, from a healthy Cluster of Kamaji
// with one worker and what the reading changes, every object at the version of the reading.
function kamajiReading(namespace: string, reading: KamajiReading): KubeObject[] {
  const metadata = (kind: string, name = namespace) => ({
    name,
    namespace,
    resourceVersion: `${kind}-${reading.version}`,
  });
  const counters = { replicas: 1, readyReplicas: 1, availableReplicas: 1, upToDateReplicas: 1 };
  const kcpStatus = { ...counters, version: "v1.36.4", ready: true, ...reading.kcp?.status };
  const controlPlane = {
    desiredReplicas: 1,
    ...Object.fromEntries(Object.keys(counters).map((key) => [key, kcpStatus[key as keyof typeof counters]])),
    ...reading.cluster?.controlPlane,
  };
  const objects: KubeObject[] = [
    {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: {
        ...metadata("Cluster"),
        ...(reading.cluster?.deleting ? { deletionTimestamp: "2026-11-22T13:00:00Z" } : {}),
      },
      spec: {},
      status: {
        controlPlane,
        conditions: reading.cluster?.conditions ?? [
          kamajiCondition("Available", "True", "Available"),
          kamajiCondition("RemoteConnectionProbe", "True", "ProbeSucceeded"),
          kamajiCondition("InfrastructureReady", "True", "Ready"),
          kamajiCondition("WorkerMachinesReady", reading.summary ?? "True"),
          kamajiCondition("Paused", "False", "NotPaused"),
        ],
      },
    },
    {
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      kind: "DevCluster",
      metadata: metadata("DevCluster"),
      spec: { controlPlaneEndpoint: { host: "172.18.255.200", port: 6443 } },
      status: { conditions: [kamajiCondition("Ready", "True", "Ready")] },
    },
    {
      apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
      kind: "KamajiControlPlane",
      metadata: {
        ...metadata("KamajiControlPlane"),
        ...(reading.kcp?.deleting
          ? { deletionTimestamp: "2026-11-22T13:00:00Z", finalizers: [FIXTURE_FINALIZER] }
          : {}),
      },
      spec: { replicas: 1, version: "v1.36.4", ...reading.kcp?.spec },
      status: {
        ...kcpStatus,
        conditions: reading.kcp?.conditions ?? [
          kamajiCondition("TenantControlPlaneCreated", "True", "Succeeded"),
          kamajiCondition("TenantControlPlaneAddressReady", "True", "Succeeded"),
          kamajiCondition("KamajiControlPlaneIsReady", "True", "Succeeded"),
          kamajiCondition("Available", "True", "Available"),
        ],
      },
    },
  ];

  if (reading.tenant !== false) {
    objects.push({
      apiVersion: "kamaji.clastix.io/v1alpha1",
      kind: "TenantControlPlane",
      metadata: metadata("TenantControlPlane"),
      spec: { kubernetes: { version: "v1.36.4" } },
      status: {
        kubernetesResources: {
          version: { status: reading.tenant?.state ?? "Ready", version: "v1.36.4" },
          deployment: { selector: `kamaji.clastix.io/name=${namespace}`, ...reading.tenant?.deployment },
        },
      },
    });
  }
  if (reading.machine !== false) {
    const summary = [kamajiCondition("MachinesReady", reading.summary ?? "True"), kamajiCondition("Paused", "False")];

    objects.push(
      {
        apiVersion: "cluster.x-k8s.io/v1beta2",
        kind: "MachineDeployment",
        metadata: metadata("MachineDeployment", `${namespace}-md-0`),
        status: { conditions: summary },
      },
      {
        apiVersion: "cluster.x-k8s.io/v1beta2",
        kind: "MachineSet",
        metadata: metadata("MachineSet", `${namespace}-md-0-a`),
        status: { conditions: summary },
      },
      {
        apiVersion: "cluster.x-k8s.io/v1beta2",
        kind: "Machine",
        metadata: metadata("Machine", `${namespace}-md-0-a-b`),
        status: {
          nodeRef: { name: `${namespace}-md-0-a-b` },
          conditions: reading.machine?.conditions ?? [
            kamajiCondition("Ready", "True", "Ready"),
            kamajiCondition("NodeReady", "True", "NodeReady"),
            kamajiCondition("NodeHealthy", "True", "NodeHealthy"),
          ],
        },
      },
    );
  }
  return objects;
}

// A cluster of the captures for a capture of a Kamaji state, which answers the readings of each namespace in the order
// given, the last one again once they run out, records every other request, and describes a Cluster at once.
function capturesProject(readings: Record<string, KubeObject[][]>): {
  project: KamajiProject;
  requests: string[][];
  applied: unknown[];
} {
  const requests: string[][] = [];
  const applied: unknown[] = [];
  const project: KamajiProject = {
    kubectl: (args) => {
      if (args[0] === "get" && args[1] === fixtureResourcesOn("captures").join(",")) {
        const queue = readings[args[3]] ?? [[]];
        const items = queue.length > 1 ? queue.shift() : queue[0];

        requests.push(["read", args[3]]);
        return JSON.stringify({ items });
      }
      requests.push(args);
      return "";
    },
    apply: (manifest) => {
      const parsed = JSON.parse(manifest);

      applied.push(...(parsed.kind === "List" ? parsed.items : [parsed]));
      requests.push(["apply"]);
    },
    kindnet: (namespace) =>
      JSON.stringify({ kind: "List", items: [{ kind: "ClusterResourceSet", metadata: { namespace } }] }),
    resources: fixtureResourcesOn("captures"),
    address: "172.18.255.200",
    describe: (namespace) => {
      requests.push(["describe", namespace]);
      return DESCRIBED.healthy.replaceAll("workload", namespace);
    },
    versions: {
      clusterApi: "v1.14.4",
      provider: "v0.22.0",
      kamaji: "26.9.3-edge",
      tenant: "v1.36.4",
      upgradeTo: "v1.37.0",
      refused: "v1.38.0",
    },
    log: () => undefined,
    // At once, but through the loop of events, so that a capture that waits for good meets the timeout of its case.
    pause: () => new Promise((resolve) => setImmediate(resolve)),
  };

  return { project, requests, applied };
}

function kamajiState(name: string): KamajiState {
  return KAMAJI_STATES.find((state) => state.name === name) as KamajiState;
}

// A reading of a state of Kamaji, twice, for the two readings that agree, and a third time, after clusterctl.
const held = (objects: KubeObject[]) => [objects, objects, objects];

describe("the states of the captures of Kamaji", () => {
  it("are nine, each with a name and a namespace of its own, apart from the states of the fixtures (SPEC-0028, P1)", () => {
    expect(KAMAJI_STATES.map((state) => [state.name, state.namespace])).toEqual(
      [
        "provisioning",
        "healthy",
        "scaling",
        "upgrading",
        "version-refused",
        "sleeping",
        "not-ready",
        "paused",
        "deleting",
      ].map((name) => [`kamaji-${name}`, `freelens-capi-kamaji-${name}`]),
    );
    for (const state of KAMAJI_STATES) {
      expect(FIXTURE_STATES.map((item) => item.namespace)).not.toContain(state.namespace);
      expect(state.worker).toBe(state.name !== "kamaji-provisioning");
    }
    expect(nextMinor("v1.37.0")).toBe("v1.38.0");
  });

  it("make each KamajiControlPlane of one replica, its Service of type LoadBalancer, with the addons CoreDNS and kube-proxy, and the endpoint of the tenant written for a worker (SPEC-0028, P1, P4)", () => {
    const withWorker = kamajiCluster("workload", "workload", {
      version: "v1.36.4",
      address: "172.18.255.200",
      worker: true,
    }) as KubeObject[];
    const without = kamajiCluster("workload", "workload", { version: "v1.36.4", worker: false }) as KubeObject[];
    const find = (objects: KubeObject[], kind: string) => objects.find((object) => object.kind === kind) as KubeObject;

    for (const objects of [withWorker, without]) {
      expect(find(objects, "KamajiControlPlane").spec).toMatchObject({
        replicas: 1,
        version: "v1.36.4",
        network: { serviceType: "LoadBalancer" },
        addons: { coreDNS: { dnsServiceIPs: ["10.128.0.10"] }, kubeProxy: {} },
      });
      expect(find(objects, "Cluster").spec).toMatchObject({
        controlPlaneRef: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KamajiControlPlane", name: "workload" },
        infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevCluster", name: "workload" },
      });
    }
    expect(find(withWorker, "DevCluster").spec).toEqual({
      controlPlaneEndpoint: { host: "172.18.255.200", port: 6443 },
      backend: { docker: {} },
    });
    expect(find(without, "DevCluster").spec).toEqual({ backend: { docker: {} } });
    expect(find(withWorker, "MachineDeployment").spec).toMatchObject({
      replicas: 1,
      template: { spec: { version: "v1.36.4" } },
    });
    expect(find(withWorker, "Cluster").metadata.labels).toEqual({ [KINDNET_LABEL.key]: KINDNET_LABEL.value });
    expect(without.map((object) => object.kind)).toEqual(["Cluster", "DevCluster", "KamajiControlPlane"]);
  });

  it("hold kamaji-provisioning by a helper Cluster in a namespace of its own, which takes the address first and which the capture does not read (SPEC-0028, P5)", async () => {
    const state = kamajiState("kamaji-provisioning");
    const waiting = kamajiReading(state.namespace, {
      version: "2",
      kcp: {
        status: {
          ready: false,
          version: "",
          replicas: undefined,
          readyReplicas: undefined,
          availableReplicas: undefined,
          upToDateReplicas: undefined,
        },
        conditions: [
          kamajiCondition("TenantControlPlaneCreated", "True", "Succeeded"),
          kamajiCondition(
            "TenantControlPlaneAddressReady",
            "False",
            "Pending",
            "Control Plane Endpoint is not yet available",
          ),
        ],
      },
      machine: false,
    });
    const { project, requests, applied } = capturesProject({
      [ADDRESS_HELPER]: [kamajiReading(ADDRESS_HELPER, { version: "1", machine: false })],
      [state.namespace]: held(waiting),
    });
    const captured = await state.capture(project, state.namespace);

    expect(state.helper).toBe(ADDRESS_HELPER);
    expect(captureNamespaces(state)).toEqual([state.namespace, ADDRESS_HELPER]);
    expect(requests.slice(0, 4)).toEqual([
      ["create", "namespace", ADDRESS_HELPER],
      ["apply"],
      ["read", ADDRESS_HELPER],
      ["create", "namespace", state.namespace],
    ]);
    expect(requests.filter((request) => request[0] === "read" && request[1] === ADDRESS_HELPER)).toHaveLength(1);
    expect(captured.objects.every((object) => object.metadata.namespace === state.namespace)).toBe(true);
    expect(captured.described).toContain(`Cluster ${state.namespace}/${state.namespace}`);
    // No worker, and no endpoint written in the DevCluster of either Cluster.
    expect(applied.filter((object) => (object as KubeObject).kind === "MachineDeployment")).toEqual([]);
    expect(
      applied
        .filter((object) => (object as KubeObject).kind === "DevCluster")
        .map((object) => (object as KubeObject).spec),
    ).toEqual([{ backend: { docker: {} } }, { backend: { docker: {} } }]);
  });

  it("stop the capture of kamaji-provisioning when its tenant gets an address", async () => {
    const state = kamajiState("kamaji-provisioning");
    const { project } = capturesProject({
      [ADDRESS_HELPER]: [kamajiReading(ADDRESS_HELPER, { version: "1", machine: false })],
      [state.namespace]: [kamajiReading(state.namespace, { version: "2", machine: false })],
    });

    await expect(state.capture(project, state.namespace)).rejects.toThrow(
      /can no longer be reached: the tenant has an address/,
    );
  });

  it("hold kamaji-scaling and kamaji-upgrading by the quota of the scripts of one Pod, made before the change (SPEC-0028, P5)", async () => {
    const scaling = kamajiState("kamaji-scaling");
    const scaled = kamajiReading(scaling.namespace, {
      version: "2",
      kcp: {
        spec: { replicas: 3 },
        status: { ready: false },
        conditions: [
          kamajiCondition(
            "KamajiControlPlaneIsReady",
            "False",
            "Failed",
            "TenantControlPlane in Unknown status, enqueue back",
          ),
          kamajiCondition("Available", "False", "NotAvailable"),
        ],
      },
      tenant: {
        state: "Unknown",
        deployment: { conditions: [kamajiCondition("ReplicaFailure", "True", "FailedCreate")] },
      },
      cluster: {
        controlPlane: { desiredReplicas: 3 },
        conditions: [kamajiCondition("Available", "False", "NotAvailable")],
      },
    });
    const first = capturesProject({
      [scaling.namespace]: [kamajiReading(scaling.namespace, { version: "1" }), ...held(scaled)],
    });

    await scaling.capture(first.project, scaling.namespace);

    const quota = first.applied.find((object) => (object as KubeObject).kind === "ResourceQuota") as KubeObject;
    const order = first.requests.map((request) => request.join(" "));

    expect(quota).toEqual({
      apiVersion: "v1",
      kind: "ResourceQuota",
      metadata: { name: "test-environment", namespace: scaling.namespace },
      spec: { hard: { pods: "1" } },
    });
    expect(
      order.indexOf(
        `scale kamajicontrolplanes.v1alpha2.controlplane.cluster.x-k8s.io ${scaling.namespace} --namespace ${scaling.namespace} --replicas 3`,
      ),
    ).toBeGreaterThan(order.lastIndexOf("apply"));

    const upgrading = kamajiState("kamaji-upgrading");
    const upgraded = kamajiReading(upgrading.namespace, {
      version: "2",
      kcp: { spec: { version: "v1.37.0" }, status: { upToDateReplicas: 0 } },
      tenant: {
        state: "Upgrading",
        deployment: { conditions: [kamajiCondition("ReplicaFailure", "True", "FailedCreate")] },
      },
    });
    const second = capturesProject({
      [upgrading.namespace]: [kamajiReading(upgrading.namespace, { version: "1" }), ...held(upgraded)],
    });

    await upgrading.capture(second.project, upgrading.namespace);
    expect(second.applied.filter((object) => (object as KubeObject).kind === "ResourceQuota")).toHaveLength(1);
    expect(second.requests.map((request) => request.join(" "))).toContain(
      `patch kamajicontrolplanes.v1alpha2.controlplane.cluster.x-k8s.io ${upgrading.namespace} --namespace ${upgrading.namespace} --type merge --patch {"spec":{"version":"v1.37.0"}}`,
    );

    // A scale that the quota did not hold stops the capture.
    const notHeld = capturesProject({
      [scaling.namespace]: [
        kamajiReading(scaling.namespace, { version: "1" }),
        kamajiReading(scaling.namespace, {
          version: "2",
          kcp: { spec: { replicas: 3 }, status: { readyReplicas: 3 } },
        }),
      ],
    });

    await expect(scaling.capture(notHeld.project, scaling.namespace)).rejects.toThrow(
      /the quota did not hold the scale/,
    );
  });

  it("read kamaji-sleeping and kamaji-not-ready only past the grace of the conditions of the Nodes of their worker, once the probe of core failed and no Pod of the tenant ends (SPEC-0028, P5)", async () => {
    const machineFailed = `${PROBE_TIME_WORDS[1]}2026-11-22T13:03:50Z`;
    const zero = { replicas: 0, readyReplicas: 0, availableReplicas: 0, upToDateReplicas: 0, ready: false };
    const reading = (namespace: string, version: string, state: string, past: boolean, ending = 0): KubeObject[] =>
      kamajiReading(namespace, {
        version,
        kcp: {
          spec: state === "Sleeping" ? { replicas: 0 } : {},
          status: zero,
          conditions: [
            kamajiCondition(
              "KamajiControlPlaneIsReady",
              "False",
              "Failed",
              `TenantControlPlane in ${state} status, enqueue back`,
            ),
            kamajiCondition("Available", "False", "NotAvailable"),
          ],
        },
        tenant: {
          state,
          deployment: {
            terminatingReplicas: ending,
            conditions: [kamajiCondition("ReplicaFailure", "True", "FailedCreate")],
          },
        },
        cluster: {
          controlPlane: state === "Sleeping" ? { desiredReplicas: 0 } : {},
          conditions: [
            kamajiCondition(
              "RemoteConnectionProbe",
              "False",
              "ProbeFailed",
              `${PROBE_TIME_WORDS[0]}2026-11-22T13:03:50Z`,
            ),
            kamajiCondition("WorkerMachinesReady", past ? "Unknown" : "True"),
          ],
        },
        machine: {
          conditions: past
            ? [
                kamajiCondition("Ready", "Unknown"),
                kamajiCondition("NodeReady", "Unknown", "ConnectionDown", machineFailed),
                kamajiCondition("NodeHealthy", "Unknown", "ConnectionDown", machineFailed),
              ]
            : [
                kamajiCondition("Ready", "True"),
                kamajiCondition("NodeReady", "True"),
                kamajiCondition("NodeHealthy", "True"),
              ],
        },
        summary: past ? "Unknown" : "True",
      });

    for (const [name, state] of [
      ["kamaji-sleeping", "Sleeping"],
      ["kamaji-not-ready", "NotReady"],
    ]) {
      const { namespace } = kamajiState(name);
      const { project, requests, applied } = capturesProject({
        [namespace]: [
          kamajiReading(namespace, { version: "1" }),
          // A Pod of the tenant still ending, then the probe failed, the worker before its grace, long enough to be read
          // three times, as a capture would take it without the grace, then past it.
          reading(namespace, "2", state, false, 1),
          ...held(reading(namespace, "3", state, false)),
          ...held(reading(namespace, "4", state, true)),
        ],
      });
      const captured = await kamajiState(name).capture(project, namespace);

      expect(captured.objects.find((object) => object.kind === "Machine")?.status?.conditions).toEqual(
        reading(namespace, "4", state, true).find((object) => object.kind === "Machine")?.status?.conditions,
      );
      expect(requests.filter((request) => request[0] === "read")).toHaveLength(8);
      if (name === "kamaji-not-ready") {
        expect(applied.find((object) => (object as KubeObject).kind === "ResourceQuota")).toMatchObject({
          spec: { hard: { pods: "0" } },
        });
        expect(requests.map((request) => request.join(" "))).toContain(
          `delete pods --namespace ${namespace} --selector kamaji.clastix.io/name=${namespace} --wait=false`,
        );
      }
    }
  });

  it("stop the capture of kamaji-paused once its KamajiControlPlane gets an event and reports Paused (SPEC-0028, P5)", async () => {
    const state = kamajiState("kamaji-paused");
    const paused = (kcpPaused: boolean) =>
      kamajiReading(state.namespace, {
        version: "2",
        cluster: { conditions: [kamajiCondition("Available", "True"), kamajiCondition("Paused", "True", "Paused")] },
        kcp: kcpPaused
          ? { conditions: [kamajiCondition("Available", "True"), kamajiCondition("Paused", "True", "Paused")] }
          : undefined,
      }).map((object) =>
        ["MachineDeployment", "MachineSet", "Machine", "DevCluster"].includes(object.kind)
          ? { ...object, status: { ...object.status, conditions: [kamajiCondition("Paused", "True", "Paused")] } }
          : object,
      );
    const { project, requests } = capturesProject({
      [state.namespace]: [kamajiReading(state.namespace, { version: "1" }), ...held(paused(false))],
    });
    const captured = await state.capture(project, state.namespace);

    expect(requests.map((request) => request.join(" "))).toContain(
      `patch clusters.v1beta2.cluster.x-k8s.io ${state.namespace} --namespace ${state.namespace} --type merge --patch {"spec":{"paused":true}}`,
    );
    expect(captured.objects.find((object) => object.kind === "KamajiControlPlane")?.status?.conditions).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ type: "Paused" })]),
    );

    const stopped = capturesProject({
      [state.namespace]: [kamajiReading(state.namespace, { version: "1" }), paused(true)],
    });

    await expect(state.capture(stopped.project, state.namespace)).rejects.toThrow(
      /can no longer be reached: the KamajiControlPlane got an event, and reports Paused/,
    );
  });

  it("hold kamaji-deleting by the finalizer of the scripts on its KamajiControlPlane, read once the worker is gone (SPEC-0028, P5)", async () => {
    const state = kamajiState("kamaji-deleting");
    const deletingReading = (machine: boolean) =>
      kamajiReading(state.namespace, {
        version: machine ? "2" : "3",
        kcp: { deleting: true },
        cluster: {
          deleting: true,
          conditions: [kamajiCondition("Deleting", "True", "WaitingForControlPlaneDeletion")],
        },
        ...(machine ? {} : { machine: false }),
      });
    const { project, requests } = capturesProject({
      [state.namespace]: [
        kamajiReading(state.namespace, { version: "1" }),
        deletingReading(true),
        ...held(deletingReading(false)),
      ],
    });
    const captured = await state.capture(project, state.namespace);
    const order = requests.map((request) => request.join(" "));
    const finalizer = order.indexOf(
      `patch kamajicontrolplanes.v1alpha2.controlplane.cluster.x-k8s.io ${state.namespace} --namespace ${state.namespace} --type merge --patch {"metadata":{"finalizers":["${FIXTURE_FINALIZER}"]}}`,
    );

    expect(finalizer).toBeGreaterThan(-1);
    expect(
      order.indexOf(
        `delete clusters.v1beta2.cluster.x-k8s.io ${state.namespace} --namespace ${state.namespace} --wait=false`,
      ),
    ).toBeGreaterThan(finalizer);
    expect(captured.objects.filter((object) => object.kind === "Machine")).toEqual([]);
  });

  it("remove with the workload cluster of a capture the finalizer of the scripts, before its deletion, and wait until the namespace is gone (SPEC-0028, P5)", async () => {
    const namespace = "freelens-capi-kamaji-deleting";
    let deleted = false;
    let namespaceDeleted = false;
    const requests: string[][] = [];
    const held = kamajiReading(namespace, { version: "1", kcp: { deleting: true }, machine: false });

    (held.find((object) => object.kind === "KamajiControlPlane") as KubeObject).metadata.finalizers = [
      "other",
      FIXTURE_FINALIZER,
    ];

    const project = {
      kubectl: (args: string[]) => {
        requests.push(args);
        if (args[0] === "get" && args[1] === "namespace") return namespaceDeleted ? "" : `namespace/${namespace}\n`;
        if (args[0] === "get") return JSON.stringify({ items: deleted ? [] : held });
        if (args[0] === "delete" && args[1] === "clusters.v1beta2.cluster.x-k8s.io") deleted = true;
        if (args[0] === "delete" && args[1] === "namespace") namespaceDeleted = true;
        return "";
      },
      resources: fixtureResourcesOn("captures"),
      log: () => undefined,
      pause: async () => undefined,
    };
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

    try {
      await removeCapture(project, namespace);
    } finally {
      log.mockRestore();
    }

    const order = requests.map((args) => args.slice(0, 3).join(" "));

    expect(order).toEqual([
      `get namespace ${namespace}`,
      `get ${fixtureResourcesOn("captures").join(",")} --namespace`,
      `patch kamajicontrolplane.v1alpha2.controlplane.cluster.x-k8s.io ${namespace}`,
      "delete clusters.v1beta2.cluster.x-k8s.io --all",
      `get ${fixtureResourcesOn("captures").join(",")} --namespace`,
      `delete namespace ${namespace}`,
      `get namespace ${namespace}`,
    ]);
    expect(requests[2]).toContain(JSON.stringify({ metadata: { finalizers: ["other"] } }));
  });
});

// The time of the last probe that succeeded, in the messages of the conditions of the Node of a worker Machine past its
// grace (K23).
const NODE_DOWN = `${PROBE_TIME_WORDS[1]}2026-11-22T13:03:50Z`;

// A tenant that no longer answers, `Sleeping` or `NotReady`, as its capture reads it once every controller has reported
// it: no Pod of it ending, the probe of core failed after a success, and the worker Machine past its grace, with the
// objects that sum it up (SPEC-0028, P5).
function unreachableReading(namespace: string, version: string, state: "Sleeping" | "NotReady"): KubeObject[] {
  return kamajiReading(namespace, {
    version,
    kcp: {
      spec: state === "Sleeping" ? { replicas: 0 } : {},
      status: { replicas: 0, readyReplicas: 0, availableReplicas: 0, upToDateReplicas: 0, ready: false },
      conditions: [
        kamajiCondition(
          "KamajiControlPlaneIsReady",
          "False",
          "Failed",
          `TenantControlPlane in ${state} status, enqueue back`,
        ),
        kamajiCondition("Available", "False", "NotAvailable"),
      ],
    },
    tenant: {
      state,
      deployment: { terminatingReplicas: 0, conditions: [kamajiCondition("ReplicaFailure", "True", "FailedCreate")] },
    },
    cluster: {
      controlPlane: state === "Sleeping" ? { desiredReplicas: 0 } : {},
      conditions: [
        kamajiCondition("RemoteConnectionProbe", "False", "ProbeFailed", `${PROBE_TIME_WORDS[0]}2026-11-22T13:03:50Z`),
        kamajiCondition("WorkerMachinesReady", "Unknown"),
      ],
    },
    machine: {
      conditions: [
        kamajiCondition("Ready", "Unknown"),
        kamajiCondition("NodeReady", "Unknown", "ConnectionDown", NODE_DOWN),
        kamajiCondition("NodeHealthy", "Unknown", "ConnectionDown", NODE_DOWN),
      ],
    },
    summary: "Unknown",
  });
}

// Each Kamaji state as its capture reads it once the state holds (SPEC-0028, P1, P5).
const READ_STATES: Record<string, (namespace: string, version: string) => KubeObject[]> = {
  "kamaji-provisioning": (namespace, version) =>
    kamajiReading(namespace, {
      version,
      kcp: {
        status: {
          ready: false,
          version: "",
          replicas: undefined,
          readyReplicas: undefined,
          availableReplicas: undefined,
          upToDateReplicas: undefined,
        },
        conditions: [
          kamajiCondition("TenantControlPlaneCreated", "True", "Succeeded"),
          kamajiCondition(
            "TenantControlPlaneAddressReady",
            "False",
            "Pending",
            "Control Plane Endpoint is not yet available",
          ),
        ],
      },
      machine: false,
    }),
  "kamaji-healthy": (namespace, version) => kamajiReading(namespace, { version }),
  "kamaji-scaling": (namespace, version) =>
    kamajiReading(namespace, {
      version,
      kcp: {
        spec: { replicas: 3 },
        status: { ready: false },
        conditions: [
          kamajiCondition(
            "KamajiControlPlaneIsReady",
            "False",
            "Failed",
            "TenantControlPlane in Unknown status, enqueue back",
          ),
          kamajiCondition("Available", "False", "NotAvailable"),
        ],
      },
      tenant: {
        state: "Unknown",
        deployment: { conditions: [kamajiCondition("ReplicaFailure", "True", "FailedCreate")] },
      },
      cluster: {
        controlPlane: { desiredReplicas: 3 },
        conditions: [kamajiCondition("Available", "False", "NotAvailable")],
      },
    }),
  "kamaji-upgrading": (namespace, version) =>
    kamajiReading(namespace, {
      version,
      kcp: { spec: { version: "v1.37.0" }, status: { upToDateReplicas: 0 } },
      tenant: {
        state: "Upgrading",
        deployment: { conditions: [kamajiCondition("ReplicaFailure", "True", "FailedCreate")] },
      },
    }),
  "kamaji-version-refused": (namespace, version) =>
    kamajiReading(namespace, {
      version,
      kcp: {
        spec: { version: "v1.38.0" },
        conditions: [
          kamajiCondition("TenantControlPlaneCreated", "False", "Pending"),
          kamajiCondition("TenantControlPlaneAddressReady", "True", "Succeeded"),
          kamajiCondition("KamajiControlPlaneIsReady", "True", "Succeeded"),
          kamajiCondition("Available", "True", "Available"),
        ],
      },
    }),
  "kamaji-sleeping": (namespace, version) => unreachableReading(namespace, version, "Sleeping"),
  "kamaji-not-ready": (namespace, version) => unreachableReading(namespace, version, "NotReady"),
  "kamaji-paused": (namespace, version) =>
    kamajiReading(namespace, {
      version,
      cluster: {
        conditions: [kamajiCondition("Available", "True", "Available"), kamajiCondition("Paused", "True", "Paused")],
      },
    }).map((object) =>
      ["MachineDeployment", "MachineSet", "Machine", "DevCluster"].includes(object.kind)
        ? { ...object, status: { ...object.status, conditions: [kamajiCondition("Paused", "True", "Paused")] } }
        : object,
    ),
  "kamaji-deleting": (namespace, version) =>
    kamajiReading(namespace, {
      version,
      kcp: { deleting: true },
      cluster: {
        deleting: true,
        conditions: [kamajiCondition("Deleting", "True", "WaitingForControlPlaneDeletion")],
      },
      machine: false,
    }),
};

// A change of the objects of a reading, made in place.
type ReadingEdit = (objects: KubeObject[], namespace: string) => void;

// Sets a field of every object of a kind, by its path in the object, or removes it with `undefined`.
function setField(kind: string, path: string, value: unknown): ReadingEdit {
  return (objects) => {
    const keys = path.split(".");

    for (const object of objects.filter((item) => item.kind === kind)) {
      let at: Record<string, unknown> = object;

      for (const key of keys.slice(0, -1)) {
        at[key] ??= {};
        at = at[key] as Record<string, unknown>;
      }
      if (value === undefined) delete at[keys[keys.length - 1]];
      else at[keys[keys.length - 1]] = value;
    }
  };
}

// Gives every object of a kind a condition in place of the one of its type, or takes that one away with no status.
function setCondition(kind: string, type: string, status?: string, reason?: string, message?: string): ReadingEdit {
  return (objects) => {
    for (const object of objects.filter((item) => item.kind === kind)) {
      const conditions = ((object.status?.conditions ?? []) as { type: string }[]).filter((item) => item.type !== type);

      object.status = {
        ...object.status,
        conditions: status ? [...conditions, kamajiCondition(type, status, reason, message)] : conditions,
      };
    }
  };
}

function removeKind(kind: string): ReadingEdit {
  return (objects) => {
    objects.splice(0, objects.length, ...objects.filter((object) => object.kind !== kind));
  };
}

function edits(...all: ReadingEdit[]): ReadingEdit {
  return (objects, namespace) => {
    for (const edit of all) edit(objects, namespace);
  };
}

const TENANT_STATE = "status.kubernetesResources.version.status";
const TENANT_DEPLOYMENT = "status.kubernetesResources.deployment";

// The waits of the two states whose tenant no longer answers (SPEC-0028, P5; "Notes and deviations"), each as an edit
// of the readings of the state that makes them miss that wait alone.
const UNREACHABLE_WAITS: [string, ReadingEdit][] = [
  ["no Pod of the tenant ending", setField("TenantControlPlane", `${TENANT_DEPLOYMENT}.terminatingReplicas`, 1)],
  ["the probe of core failed", setCondition("Cluster", "RemoteConnectionProbe", "True", "ProbeSucceeded")],
  [
    "the probe of core failed after a success, in its words",
    setCondition("Cluster", "RemoteConnectionProbe", "False", "ProbeFailed", "Remote connection not established yet"),
  ],
  ["NodeReady of the worker Machine past its grace", setCondition("Machine", "NodeReady", "True", "NodeReady")],
  ["NodeHealthy of the worker Machine past its grace", setCondition("Machine", "NodeHealthy", "True", "NodeHealthy")],
  [
    "the conditions of the Node Unknown",
    edits(
      setCondition("Machine", "NodeReady", "False", "ConnectionDown", NODE_DOWN),
      setCondition("Machine", "NodeHealthy", "False", "ConnectionDown", NODE_DOWN),
    ),
  ],
  [
    "the conditions of the Node at ConnectionDown",
    edits(
      setCondition("Machine", "NodeReady", "Unknown", "NodeConditionsFailed", NODE_DOWN),
      setCondition("Machine", "NodeHealthy", "Unknown", "NodeConditionsFailed", NODE_DOWN),
    ),
  ],
  [
    "the conditions of the Node with the time of the last probe",
    edits(
      setCondition("Machine", "NodeReady", "Unknown", "ConnectionDown", "Waiting for the Node to report"),
      setCondition("Machine", "NodeHealthy", "Unknown", "ConnectionDown", "Waiting for the Node to report"),
    ),
  ],
  ["Ready of the worker Machine no longer True", setCondition("Machine", "Ready", "True", "Ready")],
  ["MachinesReady of its MachineSet no longer True", setCondition("MachineSet", "MachinesReady", "True")],
  ["MachinesReady of its MachineDeployment no longer True", setCondition("MachineDeployment", "MachinesReady", "True")],
  ["WorkerMachinesReady of the Cluster no longer True", setCondition("Cluster", "WorkerMachinesReady", "True")],
  ["a worker Machine", removeKind("Machine")],
];

// Each wait of each Kamaji state (SPEC-0028, P5; "Notes and deviations"), as an edit of the readings of the state that
// makes them miss that wait alone.
const KAMAJI_WAITS: [string, string, ReadingEdit][] = [
  [
    "kamaji-provisioning",
    "TenantControlPlaneAddressReady False Pending on its KamajiControlPlane",
    setCondition("KamajiControlPlane", "TenantControlPlaneAddressReady"),
  ],
  [
    "kamaji-provisioning",
    "no Available on its KamajiControlPlane",
    setCondition("KamajiControlPlane", "Available", "False", "NotAvailable"),
  ],
  ["kamaji-provisioning", "its TenantControlPlane made", removeKind("TenantControlPlane")],
  [
    "kamaji-provisioning",
    "its DevCluster provisioned",
    setCondition("Cluster", "InfrastructureReady", "False", "NotProvisioned"),
  ],
  // The surge of a rollout still copied, as L11 saw it.
  [
    "kamaji-healthy",
    "the counters of the control plane copied into the Cluster",
    setField("Cluster", "status.controlPlane.replicas", 2),
  ],
  ["kamaji-healthy", "the Cluster Available True", setCondition("Cluster", "Available")],
  ["kamaji-healthy", "the Node of its worker", setField("Machine", "status.nodeRef", undefined)],
  ["kamaji-healthy", "every condition at its normal value", setCondition("DevCluster", "Ready", "False", "NotReady")],
  ["kamaji-scaling", "the scale to three replicas", setField("KamajiControlPlane", "spec.replicas", 1)],
  [
    "kamaji-scaling",
    "KamajiControlPlaneIsReady False Failed with the state Unknown",
    setCondition("KamajiControlPlane", "KamajiControlPlaneIsReady", "True", "Succeeded"),
  ],
  [
    "kamaji-scaling",
    "Available False NotAvailable on its KamajiControlPlane",
    setCondition("KamajiControlPlane", "Available", "True", "Available"),
  ],
  ["kamaji-scaling", "the tenant Unknown", setField("TenantControlPlane", TENANT_STATE, "Ready")],
  [
    "kamaji-scaling",
    "the Pod that the quota refused",
    setField("TenantControlPlane", `${TENANT_DEPLOYMENT}.conditions`, []),
  ],
  [
    "kamaji-scaling",
    "three replicas wanted by the Cluster",
    setField("Cluster", "status.controlPlane.desiredReplicas", 1),
  ],
  [
    "kamaji-scaling",
    "the counters copied into the Cluster",
    setField("Cluster", "status.controlPlane.readyReplicas", 0),
  ],
  ["kamaji-scaling", "the Cluster Available False", setCondition("Cluster", "Available", "True", "Available")],
  ["kamaji-upgrading", "the new version asked", setField("KamajiControlPlane", "spec.version", "v1.36.4")],
  ["kamaji-upgrading", "the old version reported", setField("KamajiControlPlane", "status.version", "")],
  [
    "kamaji-upgrading",
    "no replica up to date",
    edits(
      setField("KamajiControlPlane", "status.upToDateReplicas", 1),
      setField("Cluster", "status.controlPlane.upToDateReplicas", 1),
    ),
  ],
  [
    "kamaji-upgrading",
    "Available True on its KamajiControlPlane",
    setCondition("KamajiControlPlane", "Available", "False", "NotAvailable"),
  ],
  ["kamaji-upgrading", "the tenant Upgrading", setField("TenantControlPlane", TENANT_STATE, "Ready")],
  [
    "kamaji-upgrading",
    "the Pod that the quota refused",
    setField("TenantControlPlane", `${TENANT_DEPLOYMENT}.conditions`, []),
  ],
  [
    "kamaji-upgrading",
    "the counters copied into the Cluster",
    setField("Cluster", "status.controlPlane.upToDateReplicas", 1),
  ],
  ["kamaji-upgrading", "the Cluster Available True", setCondition("Cluster", "Available", "False", "NotAvailable")],
  [
    "kamaji-version-refused",
    "the version that Kamaji refuses asked",
    setField("KamajiControlPlane", "spec.version", "v1.36.4"),
  ],
  [
    "kamaji-version-refused",
    "TenantControlPlaneCreated False",
    setCondition("KamajiControlPlane", "TenantControlPlaneCreated", "True", "Succeeded"),
  ],
  [
    "kamaji-version-refused",
    "Available True on its KamajiControlPlane",
    setCondition("KamajiControlPlane", "Available", "False", "NotAvailable"),
  ],
  [
    "kamaji-version-refused",
    "the counters copied into the Cluster",
    setField("Cluster", "status.controlPlane.replicas", 2),
  ],
  ...(["Sleeping", "NotReady"] as const).flatMap((state): [string, string, ReadingEdit][] => {
    const name = state === "Sleeping" ? "kamaji-sleeping" : "kamaji-not-ready";

    return [
      [name, `the tenant ${state}`, setField("TenantControlPlane", TENANT_STATE, "Ready")],
      [
        name,
        "the counters of its KamajiControlPlane at 0",
        edits(
          setField("KamajiControlPlane", "status.readyReplicas", 1),
          setField("Cluster", "status.controlPlane.readyReplicas", 1),
        ),
      ],
      [
        name,
        `KamajiControlPlaneIsReady False with the state ${state}`,
        setCondition("KamajiControlPlane", "KamajiControlPlaneIsReady", "True", "Succeeded"),
      ],
      [
        name,
        "Available False on its KamajiControlPlane",
        setCondition("KamajiControlPlane", "Available", "True", "Available"),
      ],
      ...(state === "NotReady"
        ? [
            [
              name,
              "the Pod that the quota refused",
              setField("TenantControlPlane", `${TENANT_DEPLOYMENT}.conditions`, []),
            ] as [string, string, ReadingEdit],
          ]
        : []),
      [name, "the counters copied into the Cluster", setField("Cluster", "status.controlPlane.readyReplicas", 1)],
      ...UNREACHABLE_WAITS.map(([wait, edit]): [string, string, ReadingEdit] => [name, wait, edit]),
    ];
  }),
  [
    "kamaji-paused",
    "every object but its KamajiControlPlane Paused True",
    setCondition("MachineSet", "Paused", "False", "NotPaused"),
  ],
  ["kamaji-paused", "the Cluster Paused True", setCondition("Cluster", "Paused")],
  [
    "kamaji-deleting",
    "the Cluster waiting for the deletion of its control plane",
    setCondition("Cluster", "Deleting", "True", "WaitingForWorkersDeletion"),
  ],
  [
    "kamaji-deleting",
    "its KamajiControlPlane deleting",
    setField("KamajiControlPlane", "metadata.deletionTimestamp", undefined),
  ],
  [
    "kamaji-deleting",
    "its worker gone",
    (objects, namespace) => {
      objects.push(
        ...kamajiReading(namespace, { version: "2" }).filter((object) =>
          ["MachineDeployment", "MachineSet", "Machine"].includes(object.kind),
        ),
      );
    },
  ],
];

// Each Kamaji state that can no longer be reached once its readings show it, and why, as an edit of its readings
// (SPEC-0028, P5): those of kamaji-provisioning, kamaji-scaling and kamaji-paused have cases of their own above.
const KAMAJI_MISSED: [string, string, ReadingEdit][] = [
  [
    "kamaji-upgrading",
    "the upgrade is done: the quota did not hold it",
    setField("KamajiControlPlane", "status.version", "v1.37.0"),
  ],
  [
    "kamaji-version-refused",
    "the TenantControlPlane took the version: Kamaji did not refuse it",
    setField("TenantControlPlane", "spec.kubernetes.version", "v1.38.0"),
  ],
  ["kamaji-deleting", "the KamajiControlPlane is gone", removeKind("KamajiControlPlane")],
];

// The readings of the namespace of a Kamaji state: of the healthy Cluster first, for a state that starts from
// kamaji-healthy, then those given.
function readingsOf(state: KamajiState, ...readings: KubeObject[][]): KubeObject[][] {
  const fromHealthy = state.name !== "kamaji-provisioning" && state.name !== "kamaji-healthy";

  return [...(fromHealthy ? [READ_STATES["kamaji-healthy"](state.namespace, "1")] : []), ...readings];
}

describe("the waits of the captures of Kamaji", () => {
  it("cover every Kamaji state", () => {
    expect(Object.keys(READ_STATES)).toEqual(KAMAJI_STATES.map((state) => state.name));
    expect([...new Set(KAMAJI_WAITS.map(([name]) => name))]).toEqual(KAMAJI_STATES.map((state) => state.name));
  });

  it.each(KAMAJI_WAITS)(
    "read %s only after %s, a reading that misses it alone held for the readings of a capture (SPEC-0028, P5)",
    async (name, _wait, edit) => {
      const state = kamajiState(name);
      const before = READ_STATES[name](state.namespace, "2");
      const holds = READ_STATES[name](state.namespace, "3");

      edit(before, state.namespace);
      expect(before).not.toEqual(READ_STATES[name](state.namespace, "2"));

      const { project } = capturesProject({
        [ADDRESS_HELPER]: [kamajiReading(ADDRESS_HELPER, { version: "1", machine: false })],
        [state.namespace]: readingsOf(state, ...held(before), ...held(holds)),
      });
      const captured = await state.capture(project, state.namespace);

      expect(captured.objects).toEqual(holds);
    },
  );

  it.each(KAMAJI_MISSED)("stop the capture of %s when %s (SPEC-0028, P5)", async (name, why, edit) => {
    const state = kamajiState(name);
    const missed = READ_STATES[name](state.namespace, "2");

    edit(missed, state.namespace);

    const { project } = capturesProject({ [state.namespace]: readingsOf(state, missed) });

    await expect(state.capture(project, state.namespace)).rejects.toThrow(`can no longer be reached: ${why}`);
  });

  it("read the namespace again after clusterctl, and start the readings again when an object changed meanwhile (SPEC-0028, P6)", async () => {
    const state = kamajiState("kamaji-healthy");
    const first = READ_STATES["kamaji-healthy"](state.namespace, "1");
    const changed = READ_STATES["kamaji-healthy"](state.namespace, "2");
    const { project } = capturesProject({ [state.namespace]: [first, first, changed] });
    let runs = 0;

    project.describe = () => {
      runs += 1;
      return `the output of run ${runs} of clusterctl`;
    };

    const captured = await state.capture(project, state.namespace);

    expect(captured.objects).toEqual(changed);
    expect(captured.described).toBe("the output of run 2 of clusterctl");
  });

  it("try clusterctl and the reading after it again when either fails, as a reading that failed (SPEC-0028, P6)", async () => {
    const state = kamajiState("kamaji-healthy");
    const read = READ_STATES["kamaji-healthy"](state.namespace, "1");
    const described = capturesProject({ [state.namespace]: [read] });
    let runs = 0;

    described.project.describe = () => {
      runs += 1;
      if (runs === 1) throw new Error("clusterctl describe failed with 1");
      return `the output of run ${runs} of clusterctl`;
    };
    expect((await state.capture(described.project, state.namespace)).described).toBe(
      "the output of run 2 of clusterctl",
    );

    // The third reading failing once, after a run of clusterctl whose output it would have kept.
    const third = capturesProject({ [state.namespace]: [read] });
    const kubectl = third.project.kubectl;
    let reads = 0;

    third.project.kubectl = (args, options) => {
      if (args[0] === "get" && args[1] === fixtureResourcesOn("captures").join(",")) {
        reads += 1;
        if (reads === 3) throw new Error("kubectl get failed with 1");
      }
      return kubectl(args, options);
    };

    const captured = await state.capture(third.project, state.namespace);

    expect(captured.objects).toEqual(read);
    expect(reads).toBe(6);
    expect(third.requests.filter((request) => request[0] === "describe")).toHaveLength(2);
  });

  it("stop at the deadline of the state when clusterctl keeps failing, a pause after each of its runs (SPEC-0028, P6)", async () => {
    const state = kamajiState("kamaji-healthy");
    const read = READ_STATES["kamaji-healthy"](state.namespace, "1");
    const { project } = capturesProject({ [state.namespace]: [read] });
    const steps: string[] = [];

    project.describe = () => {
      steps.push("describe");
      throw new Error("clusterctl describe failed with 1");
    };
    // Each pause moves the clock on by a minute, so that the deadline comes; a capture that pauses a thousand times
    // has none.
    project.pause = () => {
      steps.push("pause");
      if (steps.filter((step) => step === "pause").length > 1000) throw new Error("no deadline after 1000 pauses");
      vi.setSystemTime(Date.now() + 60_000);
      return new Promise((resolve) => setImmediate(resolve));
    };
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await expect(state.capture(project, state.namespace)).rejects.toThrow(
        `${state.namespace}: every condition to be at its normal value did not happen within ${MINUTES_TO_HEALTHY} minutes: clusterctl did not describe the Cluster, or the objects could not be read after it: clusterctl describe failed with 1`,
      );
    } finally {
      vi.useRealTimers();
    }
    expect(steps.filter((step) => step === "describe").length).toBeGreaterThan(1);
    // No run of clusterctl right after another one.
    expect(steps.join(" ")).not.toContain("describe describe");
    expect(steps.at(-1)).toBe("describe");
  });

  it("change a state that starts from kamaji-healthy only once kamaji-healthy holds, its counters copied (SPEC-0028, P5)", async () => {
    const state = kamajiState("kamaji-scaling");
    const notCopied = READ_STATES["kamaji-healthy"](state.namespace, "1");

    setField("Cluster", "status.controlPlane.replicas", 2)(notCopied, state.namespace);

    const { project, requests } = capturesProject({
      [state.namespace]: [
        notCopied,
        READ_STATES["kamaji-healthy"](state.namespace, "2"),
        ...held(READ_STATES["kamaji-scaling"](state.namespace, "3")),
      ],
    });

    await state.capture(project, state.namespace);

    const order = requests.map((request) => request.join(" "));

    expect(
      order
        .slice(
          0,
          order.findIndex((request) => request.startsWith("scale ")),
        )
        .filter((request) => request.startsWith("read ")),
    ).toEqual([`read ${state.namespace}`, `read ${state.namespace}`]);
  });

  it("make the Cluster of kamaji-provisioning only once the tenant of the helper holds the one address (SPEC-0028, P5)", async () => {
    const state = kamajiState("kamaji-provisioning");
    const waiting = kamajiReading(ADDRESS_HELPER, {
      version: "1",
      kcp: {
        conditions: [
          kamajiCondition("TenantControlPlaneCreated", "True", "Succeeded"),
          kamajiCondition("TenantControlPlaneAddressReady", "False", "Pending"),
        ],
      },
      machine: false,
    });
    const { project, requests } = capturesProject({
      [ADDRESS_HELPER]: [waiting, kamajiReading(ADDRESS_HELPER, { version: "2", machine: false })],
      [state.namespace]: held(READ_STATES["kamaji-provisioning"](state.namespace, "1")),
    });

    await state.capture(project, state.namespace);
    expect(requests.slice(0, 5).map((request) => request.join(" "))).toEqual([
      `create namespace ${ADDRESS_HELPER}`,
      "apply",
      `read ${ADDRESS_HELPER}`,
      `read ${ADDRESS_HELPER}`,
      `create namespace ${state.namespace}`,
    ]);
  });

  it("reach kamaji-healthy with one worker and kindnet, and kamaji-version-refused by the minor after the version of the tenants (SPEC-0028, P1, P3, P5)", async () => {
    const healthy = kamajiState("kamaji-healthy");
    const read = READ_STATES["kamaji-healthy"](healthy.namespace, "1");
    const first = capturesProject({ [healthy.namespace]: held(read) });
    const captured = await healthy.capture(first.project, healthy.namespace);
    const applied = first.applied as KubeObject[];

    expect(captured.objects).toEqual(read);
    expect(captured.described).toContain(`Cluster ${healthy.namespace}/${healthy.namespace}`);
    expect(applied.find((object) => object.kind === "ClusterResourceSet")?.metadata.namespace).toBe(healthy.namespace);
    expect(applied.find((object) => object.kind === "MachineDeployment")?.spec).toMatchObject({
      replicas: 1,
      template: { spec: { version: "v1.36.4" } },
    });
    expect(applied.find((object) => object.kind === "DevCluster")?.spec).toMatchObject({
      controlPlaneEndpoint: { host: "172.18.255.200", port: 6443 },
    });

    const refused = kamajiState("kamaji-version-refused");
    const second = capturesProject({
      [refused.namespace]: readingsOf(refused, ...held(READ_STATES["kamaji-version-refused"](refused.namespace, "2"))),
    });

    await refused.capture(second.project, refused.namespace);
    expect(second.requests.map((request) => request.join(" "))).toContain(
      `patch kamajicontrolplanes.v1alpha2.controlplane.cluster.x-k8s.io ${refused.namespace} --namespace ${refused.namespace} --type merge --patch {"spec":{"version":"v1.38.0"}}`,
    );
  });
});

// The classes of the errors of the environment that the scripts throw, which a reporter of Vitest gets as plain objects
// and classes by their `name` alone (SPEC-0007, P16; F14).
describe("the names of the errors of the environment of the scripts", () => {
  it("give a TargetRefusal the name of its class", () => {
    const refusal = new TargetRefusal("the target is not the cluster that the scripts created");

    expect(refusal.name).toBe("TargetRefusal");
    expect(refusal).toBeInstanceOf(Error);
    expect({ ...refusal }.name).toBe("TargetRefusal");
  });

  it("throw a CommandFailure with the message of a plain Error for a command that fails and for one that does not complete", () => {
    const failed = () =>
      completed(
        "kind create",
        { status: 1, signal: null, stdout: "", stderr: "one\ntwo\nthree\nfour\n", error: undefined },
        true,
      );
    const notCompleted = () =>
      completed(
        "kubectl get",
        { status: null, signal: "SIGTERM", stdout: "", stderr: "", error: new Error("spawnSync kubectl ETIMEDOUT") },
        false,
      );

    expect(failed).toThrow(CommandFailure);
    expect(failed).toThrow("kind create failed with 1: two three four");
    expect(notCompleted).toThrow(CommandFailure);
    expect(notCompleted).toThrow("kubectl get did not complete: spawnSync kubectl ETIMEDOUT");
    for (const command of [failed, notCompleted]) {
      try {
        command();
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).name).toBe("CommandFailure");
        expect({ ...(error as Error) }.name).toBe("CommandFailure");
      }
    }
    expect(completed("kind get", { status: 0, signal: null, stdout: "kind", stderr: "", error: undefined }, true)).toBe(
      "kind",
    );
  });
});

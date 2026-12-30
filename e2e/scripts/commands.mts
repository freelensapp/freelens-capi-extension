/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The commands of the test environment, which environment.mts runs; this module runs nothing when it is
// imported.
//
//   up              the real project: a kind cluster that mounts the socket of Docker, Cluster API with an IPAM
//                   provider and a runtime extension, installed by the pinned clusterctl, and two workload clusters of
//                   the development provider
//   up-definitions  the definitions alone: a kind cluster with the definitions of the releases, as they are, and two
//                   kinds of pool of the test environment
//   down            deletes the kind clusters that the scripts created, and the containers of their workload
//                   clusters
//   demo            says how to open the cluster of the real project in Freelens
//   check-pins      downloads every pinned file from its source and checks it, with no cluster
//   capture         brings workload clusters of the real project into the states of the fixtures, and writes
//                   the objects of each state into integration/fixtures
//   fixtures-up     applies the fixtures of states to the cluster of the definitions
//   fixtures-down   removes the fixtures of states from it, or all of them
//   fixtures-check  applies the fixtures of each state, reads them back and compares them with their files
//   upgrade         takes a step of the upgrade of a workload cluster of its own on the real project, for a reviewer to
//                   follow in the app
//   up-kamaji       the cluster of the captures of SPEC-0028: a kind cluster that mounts the socket of Docker,
//                   Cluster API, MetalLB, Kamaji and the Kamaji control plane provider, on Linux on amd64 alone
//   capture-kamaji  brings workload clusters of the cluster of the captures into the states of the Kamaji
//                   captures, one at a time, and writes the objects of each state into integration/fixtures
//
// Run again, `up` and `up-definitions` resume. The scripts keep their state in a private folder outside the
// repository: for each kind cluster a kubeconfig of their own and the ID of its node, and the cache of what
// they download, which is checked against its pin every time it is used. Before every request they check that
// the API server of the kubeconfig is local and published by the node they created. They never write the
// kubeconfig of the user, and check that a run left it as it was.

import { spawnSync } from "node:child_process";
import { once } from "node:events";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { Worker } from "node:worker_threads";
import { filesOfTarball } from "./archives.mts";
import { assertKindNode, assertLocalDocker, ensure, localApiServer, workloadContainerIds } from "./checks.mts";
import {
  certManagerComponents,
  everyPinnedFile,
  helmArchive,
  ipamProviderAsset,
  kamajiChartFile,
  kamajiEtcdChart,
  kamajiExtensionPackage,
  kamajiProviderAsset,
  metallbManifest,
  operatorComponents,
  pinnedContent,
  releaseAsset,
  sourceFile,
  sveltosChart,
  sveltosExtensionPackage,
} from "./downloads.mts";
import {
  applyPlan,
  CAPTURE_TIME,
  cleanObject,
  creationLevels,
  differences,
  EXTENSION_CONFIG_RESOURCE,
  EXTENSION_CONFIGS_STATE,
  extensionConfigDifferences,
  FIXTURE_FINALIZER,
  FIXTURES_FOLDER,
  fileOf,
  fixtureFiles,
  fixtureResourcesOn,
  inNameOrder,
  objectKey,
  printedObjects,
  readExtensionConfigs,
  readFixtureSet,
  roundTripDifferences,
  secondsBetween,
  setFailuresMessage,
  timesInsideText,
} from "./fixtures.mts";
import { bringFleet, FLEET_ON_DOCKER, fleetOf } from "./fleet.mts";
import {
  assertCapturesHost,
  CONNTRACK_MAX,
  childEnvironment,
  clusterctlAsset,
  INOTIFY_LIMITS,
  inotifySettings,
  raiseConntrackMax,
  restoreConntrackMax,
} from "./host.mts";
import {
  ADDRESS_HELPER,
  assertChartDependencies,
  describedClusterRow,
  digestLines,
  KAMAJI_CLUSTER,
  KAMAJI_STATES,
  kamajiReadme,
  kamajiStatesOf,
  nextMinor,
} from "./kamaji.mts";
import {
  CORE_PROVIDER,
  chartDefinitions,
  clusterctlConfiguration,
  definitionsToApply,
  IPAM_PROVIDER,
  ipamPoolDefinitions,
  KAMAJI_PROVIDER,
  kamajiCluster,
  kindConfiguration,
  kindnetLabelArgument,
  kindnetManifest,
  kindnetResources,
  METALLB_NAMESPACE,
  METALLB_POOL,
  metallbPool,
  PROVIDER_LABEL,
  PROVIDERS,
  poolAddress,
  RUNTIME_EXTENSION_PROVIDER,
  realProjectProviders,
  repositoryFiles,
  S7,
} from "./manifests.mts";
import {
  CLUSTER_API_SOURCES,
  KAMAJI_CHART_DEFINITIONS,
  KAMAJI_CHART_FOLDER,
  kubernetesMinor,
  readPins,
} from "./pins.mts";
import { isKamajiState, SET_STATES, statesOf } from "./sets.mts";
import { changedFiles, fingerprints, kubeconfigFiles, preparePrivateFolder, stateFolder, takeLock } from "./state.mts";
import { FIXTURE_STATES, fixtureReadme, PRE_DRAIN_HOOK, PRE_TERMINATE_HOOK, readNamespace } from "./states.mts";
import { startUpgrade, takeUpgradeStep, UPGRADE_NAMESPACE, upgradeStepOf } from "./upgrade.mts";
import { parseDocuments } from "./yaml.mts";
import type { SpawnSyncReturns } from "node:child_process";

import type { PinnedFile } from "./downloads.mts";
import type { KubeObject, ScriptsCluster, SetFailure } from "./fixtures.mts";
import type { FleetCluster } from "./fleet.mts";
import type { ConntrackHost } from "./host.mts";
import type { KamajiProject, KamajiState, KamajiVersions } from "./kamaji.mts";
import type { ReleasedProvider, RepositoryFile, RepositoryVersions } from "./manifests.mts";
import type { ClusterApiAsset, Pins, WorkflowPins } from "./pins.mts";
import type { SetState } from "./sets.mts";
import type { Captured, NamespaceReader, ReadmeVersions, RealProject } from "./states.mts";
import type { UpgradeStep } from "./upgrade.mts";

const ROOT = resolve(import.meta.dirname, "..", "..");
const STATE = stateFolder(process.env, homedir());
const DOWNLOADS = join(STATE, "downloads");
const CLUSTERCTL = join(STATE, "clusterctl");
const CLUSTERCTL_CONFIG = join(CLUSTERCTL, "clusterctl.yaml");
const KUBECTL_CACHE = join(STATE, "cache", "kubectl");

// A kind cluster of the scripts: its name, which is global to the Docker daemon, its folder in the state,
// with its kubeconfig, which holds its one context, and the record of its node, the ID of the container that
// the scripts created; and the kinds that the scripts read in one of its namespaces, those that it serves
// (`fixtureResourcesOn` of fixtures.mts), so that a command reads a cluster with the kinds of that cluster alone.
export interface Tier {
  name: string;
  context: string;
  folder: string;
  kubeconfig: string;
  record: string;
  dockerSocket: boolean;
  resources: readonly string[];
}

// A kind cluster of the scripts; the kinds that they read in a namespace of it are those of its fixtures, none on the
// cluster with no definition of Cluster API, which holds no fixture.
function tier(name: string, dockerSocket: boolean, cluster: ScriptsCluster | "bare"): Tier {
  const folder = join(STATE, name);

  return {
    name,
    context: `kind-${name}`,
    folder,
    kubeconfig: join(folder, "kubeconfig"),
    record: join(folder, "node"),
    dockerSocket,
    resources: cluster === "bare" ? [] : fixtureResourcesOn(cluster),
  };
}

const DEFINITIONS = tier("freelens-capi-definitions", false, "definitions");
const MANAGEMENT = tier("freelens-capi-management", true, "real project");
// The cluster of the captures of SPEC-0028, whose node mounts the socket of Docker, as the cluster of the real project
// (P2).
const KAMAJI = tier(KAMAJI_CLUSTER, true, "captures");
// The cluster with no definition of Cluster API, at the Kubernetes of the cluster of the definitions, to which the
// scripts apply nothing: the state of the overview on a cluster where Cluster API is not installed (SPEC-0006, P18).
const BARE = tier("freelens-capi-bare", false, "bare");
// The kind clusters of the scripts.
export const TIERS: readonly Tier[] = [DEFINITIONS, MANAGEMENT, KAMAJI, BARE];
// The kinds that the scripts read in a namespace of each of their kind clusters, by its name (SPEC-0028, P6).
export const TIER_RESOURCES: Record<string, readonly string[]> = Object.fromEntries(
  TIERS.map((target) => [target.name, target.resources]),
);
// The record of the value that `net.netfilter.nf_conntrack_max` had before the scripts changed it, in the folder of the
// cluster of the captures, which `down` gives back (P2, P3).
const CONNTRACK_RECORD = join(KAMAJI.folder, "conntrack");
const HELM = join(STATE, "helm");

// A workload cluster of the real project, by its name, which is global to the Docker daemon.
export interface WorkloadName {
  name: string;
}

// The workload clusters of the real project, made from the templates of the release, with one control
// plane each: one with a MachineDeployment and kindnet, which becomes healthy, and one with a MachinePool and
// no network add-on, whose Nodes never become ready.
export interface Workload extends WorkloadName {
  flavor: string;
  workers: number;
  kindnet: boolean;
}

const WORKLOADS: readonly Workload[] = [
  { name: "freelens-capi-md", flavor: "development", workers: 2, kindnet: true },
  { name: "freelens-capi-mp", flavor: "development-mp", workers: 1, kindnet: false },
];
// The workload clusters that the captures of the fixtures make, each in the namespace of its name, which `down`
// deletes as it deletes those of `up`.
const CAPTURE_WORKLOADS: readonly WorkloadName[] = FIXTURE_STATES.filter((state) => state.capture).map((state) => ({
  name: state.namespace,
}));
// The workload clusters of the trial of S7, a test of the real tier: only the first has an infrastructure, and so
// containers, but a run that was killed leaves nothing either way.
const S7_WORKLOADS: readonly WorkloadName[] = [{ name: S7.infrastructureOnly }, { name: S7.controlPlaneOnly }];
// The workload clusters whose containers `down` deletes: those of `up`, of the captures, of the trial of S7, of the
// command `upgrade`, whose cluster is there until its step `end` (SPEC-0012, "Manual verification"), and that of the
// fleet of the demo that runs on Docker (SPEC-0027).
export const DOWN_WORKLOADS: readonly WorkloadName[] = [
  ...WORKLOADS,
  ...CAPTURE_WORKLOADS,
  ...S7_WORKLOADS,
  { name: UPGRADE_NAMESPACE },
  ...FLEET_ON_DOCKER,
];
// The workload clusters of the cluster of the captures of SPEC-0028, each in the namespace of its name, the helper
// Cluster of `kamaji-provisioning` among them, whose containers `down` deletes when the state folder records that
// cluster.
export const KAMAJI_WORKLOADS: readonly WorkloadName[] = [
  ...KAMAJI_STATES.map((state) => ({ name: state.namespace })),
  { name: ADDRESS_HELPER },
];
const NAMESPACE = "default";
const FIELD_MANAGER = "freelens-capi-environment";
const AVAILABLE_WITHIN_MINUTES = 20;
// What the real project wants of Docker, for `up` and for the captures that make workload clusters on it.
const REAL_PROJECT_NEEDS = { processors: 4, memoryGiB: 8 };

function environment(kubeconfig?: string, extra: Record<string, string> = {}): Record<string, string> {
  return childEnvironment(process.env, kubeconfig ?? join(STATE, "no-kubeconfig"), KUBECTL_CACHE, extra);
}

interface RunOptions {
  input?: string;
  env?: Record<string, string>;
  // Milliseconds.
  timeout?: number;
  // The standard output goes to the terminal, for the long commands that report their progress there.
  stream?: boolean;
  // The standard error is kept out of the terminal, and its last lines go into the error of a failure.
  quiet?: boolean;
}

// Runs a command and returns its standard output. A failure names the command by its first two words, the
// tool and its subcommand, which carry no path of the private state.
function run(command: string, args: string[], options: RunOptions = {}): string {
  const result = spawnSync(command, args, {
    env: options.env ?? environment(),
    input: options.input,
    encoding: "utf8",
    stdio: ["pipe", options.stream ? "inherit" : "pipe", options.quiet ? "pipe" : "inherit"],
    timeout: options.timeout ?? 2 * 60_000,
    maxBuffer: 256 * 1024 * 1024,
  });
  const what = [basename(command), ...args.slice(0, 2).filter((arg) => !arg.startsWith("-"))].join(" ");

  return completed(what, result, options.quiet === true);
}

// A command of the scripts that did not complete, or that failed. Its `name` is that of its class, so that a reporter
// of Vitest, which gets an error of a worker as a plain object, classes it by its name as a failure of the environment
// (SPEC-0007, P16; F14). It extends `Error` and keeps the message of the plain `Error` that the scripts threw before
// it, so a caller that catches an `Error` gets what it got.
export class CommandFailure extends Error {
  name = "CommandFailure";
}

// The output of a command that completed with 0, else a `CommandFailure` that names the command by its first words and
// says how it ended, with the last lines of its standard error when it kept them out of the terminal.
export function completed(
  what: string,
  result: Pick<SpawnSyncReturns<string>, "error" | "status" | "signal" | "stdout" | "stderr">,
  quiet: boolean,
): string {
  if (result.error) {
    throw new CommandFailure(`${what} did not complete: ${result.error.message}`);
  }
  if (result.status !== 0) {
    const detail = quiet ? (result.stderr ?? "").trim().split("\n").slice(-3).join(" ") : "";

    throw new CommandFailure(`${what} failed with ${result.status ?? result.signal}${detail ? `: ${detail}` : ""}`);
  }
  return result.stdout ?? "";
}

function lines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// The ID of the node of a kind cluster that the scripts recorded when they created it.
function recordedNode(target: Tier): string | undefined {
  try {
    return readFileSync(target.record, "utf8").trim() || undefined;
  } catch {
    return undefined;
  }
}

// The ID of the control plane container of the kind cluster of that name, when Docker has one.
function nodeId(target: Tier): string | undefined {
  try {
    const format = ["--type", "container", "--format", "{{.Id}}"];

    return run("docker", ["inspect", ...format, `${target.name}-control-plane`], { quiet: true }).trim() || undefined;
  } catch {
    return undefined;
  }
}

// What the checks of a target read: the kubeconfig of the scripts, as kubectl prints it without asking any
// server, and the node of the kind cluster of that name, as Docker prints it.
interface TargetFacts {
  config: unknown;
  node: unknown;
}

function targetFacts(target: Tier): TargetFacts {
  return {
    config: JSON.parse(
      run("kubectl", ["config", "view", "--raw", "--output", "json", "--kubeconfig", target.kubeconfig], {
        env: environment(target.kubeconfig),
        quiet: true,
      }),
    ),
    node: JSON.parse(
      run("docker", ["inspect", "--type", "container", `${target.name}-control-plane`], { quiet: true }),
    ),
  };
}

// A refusal of the checks of a target. A wait reads again after a request that failed, which may succeed later, and
// stops at once on a refusal, since no retry makes another cluster the one that the scripts created. Its `name` is that
// of its class, so that a reporter of Vitest classes it by its name as a failure of the environment (SPEC-0007, P16;
// F14).
export class TargetRefusal extends Error {
  name = "TargetRefusal";
}

// The checks of a target before any request: the kubeconfig of the scripts holds one context, whose API
// server is on a loopback address, published there by the node that the scripts recorded when they created
// the cluster.
function checkTarget(target: Tier, facts: TargetFacts): void {
  try {
    assertKindNode(facts.node, {
      name: target.name,
      server: localApiServer(facts.config, target.context),
      nodeId: recordedNode(target),
      dockerSocket: target.dockerSocket,
    });
  } catch (error) {
    throw new TargetRefusal(message(error));
  }
}

function verifyTarget(target: Tier): void {
  if (!existsSync(target.kubeconfig)) {
    throw new TargetRefusal(`The state folder has no kubeconfig of ${target.name}: take it down`);
  }
  checkTarget(target, targetFacts(target));
}

function kubectlArguments(target: Tier, args: string[]): string[] {
  return [...args, "--kubeconfig", target.kubeconfig, "--context", target.context, "--cache-dir", KUBECTL_CACHE];
}

function kubectl(target: Tier, args: string[], options: RunOptions = {}): string {
  verifyTarget(target);
  return run("kubectl", kubectlArguments(target, args), { ...options, env: environment(target.kubeconfig) });
}

// The environment of clusterctl: ClusterTopology on, as the release asks for ClusterClasses, no check for a
// newer clusterctl, and a home and a configuration folder of the scripts in place of those of the user,
// where clusterctl would look for a configuration of its own; then `variables`, those that a command sets for the
// components that it installs.
function clusterctlEnvironment(kubeconfig?: string, variables: Record<string, string> = {}): Record<string, string> {
  const home = join(CLUSTERCTL, "home");

  return environment(kubeconfig, {
    CLUSTER_TOPOLOGY: "true",
    CLUSTERCTL_DISABLE_VERSIONCHECK: "true",
    HOME: home,
    XDG_CONFIG_HOME: home,
    ...variables,
  });
}

function clusterctl(
  binary: string,
  target: Tier,
  args: string[],
  options: RunOptions & { variables?: Record<string, string> } = {},
): string {
  verifyTarget(target);
  return run(
    binary,
    [
      ...args,
      ...["--config", CLUSTERCTL_CONFIG],
      ...["--kubeconfig", target.kubeconfig, "--kubeconfig-context", target.context],
    ],
    { ...options, env: clusterctlEnvironment(target.kubeconfig, options.variables) },
  );
}

// The environment of helm: its homes in the state folder, in place of those of the user, so that no repository, plugin
// or registry of the user applies.
function helmEnvironment(kubeconfig: string): Record<string, string> {
  return environment(kubeconfig, {
    HELM_CACHE_HOME: join(HELM, "cache"),
    HELM_CONFIG_HOME: join(HELM, "config"),
    HELM_DATA_HOME: join(HELM, "data"),
  });
}

// The pinned helm on a tier, with the target checked before the request.
function helm(binary: string, target: Tier, args: string[], options: RunOptions = {}): string {
  verifyTarget(target);
  return run(binary, [...args, "--kubeconfig", target.kubeconfig, "--kube-context", target.context], {
    ...options,
    env: helmEnvironment(target.kubeconfig),
  });
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

// Docker, before any command that uses it does anything: the local one, which runs Linux containers.
function localDocker(): void {
  const endpoint = run("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"], {
    quiet: true,
  }).trim();

  assertLocalDocker(process.env.DOCKER_HOST, endpoint);

  const info = JSON.parse(run("docker", ["info", "--format", "{{json .}}"], { quiet: true })) as { OSType?: string };

  ensure(info.OSType === "linux", "Docker does not run Linux containers");
}

// The tools: kind at the version that the integration workflow pins, and a kubectl near the Kubernetes of the
// kind clusters. What a tier wants of Docker is said when it has less, and not enforced: the nodes are what
// decides.
function preflight(workflow: WorkflowPins, kubernetes: string, needs: { processors: number; memoryGiB: number }): void {
  const docker = JSON.parse(run("docker", ["info", "--format", "{{json .}}"], { quiet: true })) as {
    NCPU?: number;
    MemTotal?: number;
  };

  if ((docker.MemTotal ?? 0) < needs.memoryGiB * 1024 ** 3 || (docker.NCPU ?? 0) < needs.processors) {
    console.warn(
      `Warning: Docker has ${docker.NCPU} processors and ${((docker.MemTotal ?? 0) / 1024 ** 3).toFixed(1)} GiB of memory; this environment wants ${needs.processors} processors and ${needs.memoryGiB} GiB.`,
    );
  }

  const kind = /^kind v(\S+)/.exec(run("kind", ["version"], { quiet: true }));

  ensure(
    kind?.[1] === workflow.kind,
    `The scripts need kind ${workflow.kind}, the version that the integration workflow pins, and found ${kind?.[1] ?? "none"}`,
  );

  const client = JSON.parse(run("kubectl", ["version", "--client", "--output", "json"], { quiet: true })) as {
    clientVersion?: { major?: string; minor?: string };
  };
  const skew = Math.abs(Number.parseInt(client.clientVersion?.minor ?? "", 10) - kubernetesMinor(kubernetes));

  if (!(skew <= 1)) {
    console.warn(
      `Warning: kubectl ${client.clientVersion?.major}.${client.clientVersion?.minor} is more than one minor version away from Kubernetes ${kubernetes}.`,
    );
  }
}

// `net.netfilter.nf_conntrack_max` of the host, as the scripts read it from /proc and set it with `sudo -n sysctl`, as
// the limits of inotify, and the record of the value that the host had, in the folder of the cluster of the captures,
// which `down` gives back (SPEC-0028, P2, P3).
const CONNTRACK_HOST: ConntrackHost = {
  read: () => {
    try {
      const value = readFileSync(`/proc/sys/${CONNTRACK_MAX.replaceAll(".", "/")}`, "utf8").trim();

      return /^\d+$/.test(value) ? Number(value) : undefined;
    } catch {
      return undefined;
    }
  },
  write: (setting) =>
    spawnSync("sudo", ["-n", "sysctl", "-w", setting], {
      env: environment(),
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 30_000,
    }).status === 0,
  recorded: () => (existsSync(CONNTRACK_RECORD) ? readFileSync(CONNTRACK_RECORD, "utf8") : undefined),
  record: (value) => {
    mkdirSync(KAMAJI.folder, { recursive: true });
    writeFileSync(CONNTRACK_RECORD, `${value}\n`);
  },
  forget: () => rmSync(CONNTRACK_RECORD, { force: true }),
  recordFile: CONNTRACK_RECORD,
  log: (line) => console.log(line),
};

// On the host of the cluster of the captures, `net.netfilter.nf_conntrack_max` at the value that kube-proxy computes
// for the processors of the host, before any worker joins a tenant (SPEC-0028, P3; L4). A value that the scripts cannot
// set stops the command, since no worker becomes ready without it.
function setConntrackMax(): void {
  raiseConntrackMax(CONNTRACK_HOST, cpus().length);
}

// On Linux, the limits of inotify of the workload clusters, raised when they are lower, or a warning.
function raiseInotifyLimits(): void {
  if (process.platform !== "linux") return;

  const current: Record<string, number> = {};

  for (const key of Object.keys(INOTIFY_LIMITS)) {
    try {
      current[key] = Number(readFileSync(`/proc/sys/${key.replaceAll(".", "/")}`, "utf8"));
    } catch {
      // A limit that cannot be read is raised as one that is lower.
    }
  }

  const settings = inotifySettings(current);

  if (!settings.length) return;

  const result = spawnSync("sudo", ["-n", "sysctl", "-w", ...settings], {
    env: environment(),
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 30_000,
  });

  if (result.status === 0) {
    console.log(`Raised the limits of inotify: ${settings.join(" ")}`);
  } else {
    console.warn(
      `Warning: could not raise the limits of inotify (sudo -n sysctl failed). The workload clusters may fail: their nodes can exit as they start. Raise them with: sudo sysctl -w ${settings.join(" ")}`,
    );
  }
}

function asset(pins: Pins, name: ClusterApiAsset): Promise<Buffer> {
  return pinnedContent(releaseAsset(pins, DOWNLOADS, name));
}

// The release and the commit that clusterctl reports are those of the pins: the binary is the one of the
// release, and the commit of the pins is the one of its tag.
function checkClusterctlVersion(binary: string, pins: Pins): void {
  const version = JSON.parse(
    run(binary, ["version", "--output", "json", "--config", CLUSTERCTL_CONFIG], {
      env: clusterctlEnvironment(),
      quiet: true,
    }),
  ) as { clusterctl?: { gitVersion?: string; gitCommit?: string } };

  ensure(
    version.clusterctl?.gitVersion === pins.clusterApi.version &&
      version.clusterctl.gitCommit === pins.clusterApi.commit,
    `The pinned clusterctl is ${version.clusterctl?.gitVersion} at ${version.clusterctl?.gitCommit}, and the pins say ${pins.clusterApi.version} at ${pins.clusterApi.commit}`,
  );
}

// clusterctl for this system, checked against its pin, then against the release and the commit of the pins.
// The local repository and the configuration of clusterctl are written first.
async function clusterctlBinary(pins: Pins): Promise<string> {
  const pinned = releaseAsset(pins, DOWNLOADS, clusterctlAsset(process.platform, process.arch));

  await pinnedContent(pinned);
  checkClusterctlVersion(pinned.file, pins);
  return pinned.file;
}

// The pinned file that a file of the local repository is a copy of.
function repositoryAsset(pins: Pins, item: RepositoryFile): PinnedFile {
  switch (item.release) {
    case "clusterApi":
      return releaseAsset(pins, DOWNLOADS, item.file);
    case "certManager":
      return certManagerComponents(pins, DOWNLOADS);
    case "ipam":
      return ipamProviderAsset(pins, DOWNLOADS, item.file);
    case "kamaji":
      return kamajiProviderAsset(pins, DOWNLOADS, item.file);
  }
}

// The local repository of clusterctl, the files of `repositoryFiles`, written from the checked files at every run: for the
// real project those of the IPAM provider and of the runtime extension too (SPEC-0015, P16), for the cluster of the
// captures those of the Kamaji control plane provider (SPEC-0028, P3).
async function writeRepository(pins: Pins, options: { kamaji?: boolean } = {}): Promise<void> {
  const repository = join(CLUSTERCTL, "repository");
  const overrides = join(CLUSTERCTL, "overrides");
  const versions: RepositoryVersions = {
    clusterApi: pins.clusterApi.version,
    certManager: pins.certManager.version,
    ...(options.kamaji ? { kamaji: pins.kamajiProvider.version } : { ipam: pins.ipamProvider.version }),
  };

  rmSync(repository, { recursive: true, force: true });
  for (const item of repositoryFiles(versions)) {
    const folder = join(repository, item.folder);

    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, item.file), await pinnedContent(repositoryAsset(pins, item)));
  }
  mkdirSync(overrides, { recursive: true });
  writeFileSync(CLUSTERCTL_CONFIG, clusterctlConfiguration(repository, overrides, versions));
}

function kindClusters(): string[] {
  return lines(run("kind", ["get", "clusters"], { quiet: true }));
}

// The kind cluster of a tier: created with the node image of the Kubernetes of the pins, and its node
// recorded; or used again when it exists and the state folder has its kubeconfig and the record of its node.
// A kind cluster of that name that the scripts did not create from this state folder is refused, not
// adopted. Either way the target is checked before anything else is done with it.
function ensureKindCluster(target: Tier, kubernetes: string): void {
  mkdirSync(target.folder, { recursive: true });
  if (kindClusters().includes(target.name)) {
    ensure(
      existsSync(target.kubeconfig) && recordedNode(target) !== undefined,
      `The kind cluster ${target.name} exists, and the state folder has no kubeconfig or no record of it, so the scripts did not create it from there. If it is yours, delete it with kind delete cluster --name ${target.name}, then run this command again`,
    );
    console.log(`The kind cluster ${target.name} exists, and is used again`);
  } else {
    const configuration = join(target.folder, "kind.yaml");

    writeFileSync(configuration, kindConfiguration(target.dockerSocket));
    rmSync(target.kubeconfig, { force: true });
    rmSync(target.record, { force: true });
    console.log(`Creating the kind cluster ${target.name}, with kindest/node:${kubernetes}`);
    run(
      "kind",
      [
        "create",
        "cluster",
        ...["--name", target.name, "--image", `kindest/node:${kubernetes}`],
        ...["--config", configuration, "--kubeconfig", target.kubeconfig, "--wait", "5m"],
      ],
      { stream: true, timeout: 20 * 60_000 },
    );

    const id = nodeId(target);

    ensure(id, `kind created ${target.name}, and Docker has no node of it`);
    writeFileSync(target.record, `${id}\n`);
  }
  verifyTarget(target);
}

// The containers of a workload cluster, by the label that the development provider gives each of them,
// checked as `workloadContainerIds` says.
function workloadContainers(workload: WorkloadName): string[] {
  const ids = lines(
    run("docker", ["ps", "--all", "--quiet", "--filter", `label=io.x-k8s.kind.cluster=${workload.name}`], {
      quiet: true,
    }),
  );

  if (!ids.length) return [];
  return workloadContainerIds(
    JSON.parse(run("docker", ["inspect", "--type", "container", ...ids], { quiet: true })),
    workload.name,
  );
}

export interface InventoryProvider {
  metadata: { namespace: string };
  providerName: string;
  type: string;
  version: string;
}

type ExpectedProvider = Pick<ReleasedProvider, "type" | "name" | "version">;

// The providers of the inventory of clusterctl against those that a cluster of the scripts runs, each at its own
// release: those that it lacks, which `up` or `up-kamaji` installs, and every other, at another release or one more,
// which they refuse, and a capture too, since its sets would come from those controllers under the name of the pins.
function inventoryAgainstPins(
  installed: readonly InventoryProvider[],
  expected: readonly ExpectedProvider[],
  cluster: string,
): { missing: ExpectedProvider[]; other: string[] } {
  return {
    missing: expected
      .filter(
        (provider) => !installed.some((item) => item.type === provider.type && item.providerName === provider.name),
      )
      .map(({ type, name, version }) => ({ type, name, version })),
    other: installed.flatMap((item) => {
      const pinned = expected.find((provider) => provider.type === item.type && provider.name === item.providerName);

      if (!pinned) {
        return [`${item.type} ${item.providerName} is installed, and ${cluster} runs no such provider`];
      }
      return item.version === pinned.version
        ? []
        : [`${item.type} ${item.providerName} is installed at ${item.version}, and the pins say ${pinned.version}`];
    }),
  };
}

// The providers of the real project against the pins (SPEC-0015, P16): those of PROVIDERS and the runtime extension at
// the release of Cluster API, the IPAM provider at its own, and nothing else.
export function providersAgainstPins(
  installed: readonly InventoryProvider[],
  versions: { clusterApi: string; ipam: string },
): { missing: ExpectedProvider[]; other: string[] } {
  return inventoryAgainstPins(installed, realProjectProviders(versions), "the real project");
}

// The providers of the cluster of the captures against the pins (SPEC-0028, P3): those of PROVIDERS at the release of
// Cluster API and the Kamaji control plane provider at its own, and nothing else.
export function kamajiProvidersAgainstPins(
  installed: readonly InventoryProvider[],
  versions: { clusterApi: string; kamaji: string },
): { missing: ExpectedProvider[]; other: string[] } {
  return inventoryAgainstPins(
    installed,
    [
      ...PROVIDERS.map((provider) => ({ ...provider, version: versions.clusterApi })),
      { ...KAMAJI_PROVIDER, version: versions.kamaji },
    ],
    "the cluster of the captures",
  );
}

// What `runtimeSdkProblem` reads of a Deployment.
export interface ProviderDeployment {
  metadata: { labels?: Record<string, string> };
  spec: { template: { spec: { containers: { args?: string[] }[] } } };
}

// Why the core manager of the real project cannot read an ExtensionConfig, from the Deployments of the cluster, or
// undefined when it runs with the gate RuntimeSDK (SPEC-0015, P16). A real project that was brought up without it is
// refused: clusterctl sets the gates of the core when it installs it, and never changes an installed one.
export function runtimeSdkProblem(deployments: readonly ProviderDeployment[]): string | undefined {
  const gates = "--feature-gates=";
  const on = deployments
    .filter((deployment) => deployment.metadata.labels?.[PROVIDER_LABEL] === CORE_PROVIDER.label)
    .flatMap((deployment) => deployment.spec.template.spec.containers.flatMap((container) => container.args ?? []))
    .some((arg) => arg.startsWith(gates) && arg.slice(gates.length).split(",").includes("RuntimeSDK=true"));

  return on
    ? undefined
    : "The core manager of the real project does not run with the gate RuntimeSDK, which clusterctl turns on only as it installs it: take the environment down, and bring it up again";
}

// The Deployments of the core provider of the real project, as clusterctl labels them.
function coreDeployments(): ProviderDeployment[] {
  return (
    JSON.parse(
      kubectl(MANAGEMENT, [
        ...["get", "deployments.v1.apps", "--all-namespaces"],
        ...["--selector", `${PROVIDER_LABEL}=${CORE_PROVIDER.label}`, "--output", "json"],
      ]),
    ) as { items: ProviderDeployment[] }
  ).items;
}

// Refuses a real project whose core manager is installed and runs without the gate RuntimeSDK. The Deployments are read
// only when the core is installed.
function assertRuntimeSdk(
  missing: readonly ExpectedProvider[],
  deployments: () => readonly ProviderDeployment[],
): void {
  if (missing.some((provider) => provider.type === CORE_PROVIDER.type)) return;

  const problem = runtimeSdkProblem(deployments());

  ensure(!problem, problem ?? "");
}

// Refuses a real project whose providers are not those of the pins, or whose core manager runs without the gate
// RuntimeSDK. The gate goes first: a real project of before the two of SPEC-0015, P16 lacks them too, and `up` does not
// add them to it.
export function assertRealProject(
  installed: readonly InventoryProvider[],
  versions: { clusterApi: string; ipam: string },
  deployments: () => readonly ProviderDeployment[],
): void {
  const { missing, other } = providersAgainstPins(installed, versions);

  assertRuntimeSdk(missing, deployments);
  ensure(
    !missing.length,
    `The cluster of the real project lacks ${missing.map((provider) => `${provider.type} ${provider.name}`).join(", ")}: run pnpm e2e:cluster:up first`,
  );
  ensure(!other.length, `${other.join("; ")}: take the environment down, and bring it up again`);
}

function assertRealProjectProviders(pins: Pins): void {
  assertRealProject(
    installedProviders(),
    { clusterApi: pins.clusterApi.version, ipam: pins.ipamProvider.version },
    coreDeployments,
  );
}

// The option of `clusterctl init` for each type of provider.
const PROVIDER_FLAGS: Record<ReleasedProvider["type"], string> = {
  CoreProvider: "--core",
  BootstrapProvider: "--bootstrap",
  ControlPlaneProvider: "--control-plane",
  InfrastructureProvider: "--infrastructure",
  IPAMProvider: "--ipam",
  RuntimeExtensionProvider: "--runtime-extension",
};

// The arguments of clusterctl that install these providers, each at its release, and wait for them.
export function initArguments(providers: readonly ExpectedProvider[]): string[] {
  return [
    "init",
    ...providers.flatMap(({ type, name, version }) => [PROVIDER_FLAGS[type], `${name}:${version}`]),
    ...["--wait-providers", "--wait-provider-timeout", "900"],
  ];
}

// One `clusterctl init` of `up`: the providers that it installs, and the variables that it runs with.
interface ProviderInit {
  providers: ExpectedProvider[];
  variables: Record<string, string>;
}

// What `up` installs on the real project, from its inventory: a run that resumes installs only the missing ones, since
// clusterctl refuses to install a provider twice. The four of PROVIDERS go first, with the variable that turns on the gate
// RuntimeSDK of the core, and the IPAM provider and the runtime extension after them, by an `init` of their own (SPEC-0015,
// P16); undefined for one that has nothing to install. A cluster with another provider, or whose core was installed
// without the gate, is refused, and nothing is added to it.
export function realProjectInits(
  installed: readonly InventoryProvider[],
  versions: { clusterApi: string; ipam: string },
  deployments: () => readonly ProviderDeployment[],
): { core: ProviderInit | undefined; last: ProviderInit | undefined } {
  const { missing, other } = providersAgainstPins(installed, versions);

  ensure(!other.length, `${other.join("; ")}: take the environment down first`);
  assertRuntimeSdk(missing, deployments);

  const ofTheirOwn: readonly string[] = [IPAM_PROVIDER.type, RUNTIME_EXTENSION_PROVIDER.type];
  const core = missing.filter((provider) => !ofTheirOwn.includes(provider.type));
  const last = missing.filter((provider) => ofTheirOwn.includes(provider.type));

  return {
    core: core.length ? { providers: core, variables: { EXP_RUNTIME_SDK: "true" } } : undefined,
    last: last.length ? { providers: last, variables: {} } : undefined,
  };
}

// The inventory of clusterctl in the cluster of a tier, the real project by default, empty before its definition
// exists.
function installedProviders(target: Tier = MANAGEMENT): InventoryProvider[] {
  const definition = ["customresourcedefinitions", "providers.clusterctl.cluster.x-k8s.io"];

  if (!kubectl(target, ["get", ...definition, "--ignore-not-found", "--output", "name"]).trim()) return [];
  return (
    JSON.parse(
      kubectl(target, [
        "get",
        "providers.v1alpha3.clusterctl.cluster.x-k8s.io",
        "--all-namespaces",
        "--output",
        "json",
      ]),
    ) as { items: InventoryProvider[] }
  ).items;
}

async function up(): Promise<void> {
  const { pins, workflow } = readPins(ROOT);
  const { version, workloadKubernetesVersion } = pins.clusterApi;

  preflight(workflow, pins.managementKubernetes.version, REAL_PROJECT_NEEDS);
  raiseInotifyLimits();
  await writeRepository(pins);

  const binary = await clusterctlBinary(pins);
  const kindnet = kindnetManifest(
    (await pinnedContent(sourceFile(pins, DOWNLOADS, "test/e2e/data/cni/kindnet/kindnet.yaml"))).toString("utf8"),
  );

  ensureKindCluster(MANAGEMENT, pins.managementKubernetes.version);

  const { core, last } = realProjectInits(
    installedProviders(),
    { clusterApi: version, ipam: pins.ipamProvider.version },
    coreDeployments,
  );
  const available = () => {
    for (const namespace of new Set(["cert-manager", ...installedProviders().map((item) => item.metadata.namespace)])) {
      deploymentsAvailable(MANAGEMENT, namespace);
    }
  };

  if (core) {
    console.log(`Installing Cluster API ${version} with clusterctl, with ClusterTopology and RuntimeSDK on`);
    clusterctl(binary, MANAGEMENT, initArguments(core.providers), {
      stream: true,
      timeout: 40 * 60_000,
      variables: core.variables,
    });
  } else {
    console.log(`Cluster API ${version} is installed`);
  }
  available();
  if (last) {
    const words = last.providers.map(
      (provider) =>
        `the ${provider.type === IPAM_PROVIDER.type ? "IPAM provider" : "runtime extension"} ${provider.name} ${provider.version}`,
    );

    console.log(`Installing ${words.join(" and ")}`);
    clusterctl(binary, MANAGEMENT, initArguments(last.providers), {
      stream: true,
      timeout: 20 * 60_000,
      variables: last.variables,
    });
    // clusterctl returns before the image of a provider is pulled.
    available();
  }

  kubectl(MANAGEMENT, ["apply", "--server-side", "--field-manager", FIELD_MANAGER, "--filename", "-"], {
    input: kindnetResources(kindnet, NAMESPACE),
  });
  for (const workload of WORKLOADS) {
    const cluster = ["clusters.v1beta2.cluster.x-k8s.io", workload.name, "--namespace", NAMESPACE];

    if (kubectl(MANAGEMENT, ["get", ...cluster, "--ignore-not-found", "--output", "name"]).trim()) {
      console.log(`The workload cluster ${workload.name} exists`);
    } else {
      ensure(
        !workloadContainers(workload).length,
        `Containers of a workload cluster named ${workload.name} exist, and the management cluster has no Cluster of that name: take the environment down first`,
      );
      console.log(
        `Creating the workload cluster ${workload.name}, from the template of the flavor ${workload.flavor}, with Kubernetes ${workloadKubernetesVersion}`,
      );
      kubectl(MANAGEMENT, ["apply", "--server-side", "--field-manager", FIELD_MANAGER, "--filename", "-"], {
        input: clusterctl(binary, MANAGEMENT, [
          ...["generate", "cluster", workload.name, "--flavor", workload.flavor],
          ...["--infrastructure", `docker:${version}`, "--kubernetes-version", workloadKubernetesVersion],
          ...["--control-plane-machine-count", "1", "--worker-machine-count", String(workload.workers)],
          ...["--target-namespace", NAMESPACE],
        ]),
      });
    }
    if (workload.kindnet) {
      kubectl(MANAGEMENT, ["label", ...cluster, kindnetLabelArgument(), "--overwrite"]);
    }
  }

  await waitAvailable(WORKLOADS[0]);
  console.log(kubectl(MANAGEMENT, ["get", "clusters.v1beta2.cluster.x-k8s.io", "--all-namespaces"]).trimEnd());
  console.log(`The real project is up: kubeconfig ${MANAGEMENT.kubeconfig}, context ${MANAGEMENT.context}`);
}

interface Condition {
  type: string;
  status: string;
  reason?: string;
  message?: string;
}

// Waits until a workload cluster reports Available True, saying how far it is when its state changes, and
// at least once a minute. A request that fails, or a target that cannot be read, is tried again until the
// deadline; a target that is read and refused stops the wait at once.
async function waitAvailable(workload: Workload): Promise<void> {
  const deadline = Date.now() + AVAILABLE_WITHIN_MINUTES * 60_000;
  let said = "";
  let saidAt = 0;

  for (;;) {
    let state = "";
    let facts: TargetFacts | undefined;
    let available: Condition | undefined;

    try {
      facts = targetFacts(MANAGEMENT);
    } catch (error) {
      state = `its target could not be read: ${message(error)}`;
    }
    if (facts) {
      checkTarget(MANAGEMENT, facts);
      try {
        const get = ["get", "clusters.v1beta2.cluster.x-k8s.io", workload.name, "--namespace", NAMESPACE];
        const cluster = JSON.parse(
          run("kubectl", kubectlArguments(MANAGEMENT, [...get, "--output", "json"]), {
            env: environment(MANAGEMENT.kubeconfig),
            quiet: true,
          }),
        ) as { status?: { phase?: string; conditions?: Condition[] } };

        available = cluster.status?.conditions?.find((condition) => condition.type === "Available");
        if (available?.status === "True") {
          console.log(`The workload cluster ${workload.name} reports Available True`);
          return;
        }
        state = `phase ${cluster.status?.phase ?? "not reported"}, Available ${available?.status ?? "not reported"}${available?.reason ? `, ${available.reason}` : ""}`;
      } catch (error) {
        state = `the request failed: ${message(error)}`;
      }
    }
    if (state !== said || Date.now() - saidAt >= 60_000) {
      console.log(`Waiting for ${workload.name} to report Available True: ${state}`);
      said = state;
      saidAt = Date.now();
    }
    ensure(
      Date.now() < deadline,
      `${workload.name} did not report Available True within ${AVAILABLE_WITHIN_MINUTES} minutes: ${state}${available?.message ? `, ${available.message.split("\n")[0]}` : ""}`,
    );
    await delay(10_000);
  }
}

async function upDefinitions(): Promise<void> {
  const { pins, workflow } = readPins(ROOT);
  const files: { name: string; content: Buffer }[] = [];

  preflight(workflow, pins.managementKubernetes.version, { processors: 2, memoryGiB: 2 });
  for (const name of [
    "core-components.yaml",
    "bootstrap-components.yaml",
    "control-plane-components.yaml",
    "infrastructure-components-development.yaml",
  ] as const) {
    files.push({ name, content: await asset(pins, name) });
  }
  files.push({
    name: "operator-components.yaml",
    content: await pinnedContent(operatorComponents(pins, DOWNLOADS)),
  });
  files.push({
    name: CLUSTER_API_SOURCES[0],
    content: await pinnedContent(sourceFile(pins, DOWNLOADS, CLUSTER_API_SOURCES[0])),
  });

  const kamajiChart: { name: string; text: string }[] = [];

  for (const path of KAMAJI_CHART_DEFINITIONS) {
    kamajiChart.push({
      name: path,
      text: (await pinnedContent(kamajiChartFile(pins, DOWNLOADS, path))).toString("utf8"),
    });
  }

  const definitions = definitionsToApply({
    releases: files.map(({ name, content }) => ({ name, text: content.toString("utf8") })),
    kamajiProvider: (
      await pinnedContent(kamajiProviderAsset(pins, DOWNLOADS, "control-plane-components.yaml"))
    ).toString("utf8"),
    kamajiChart,
  });

  ensureKindCluster(DEFINITIONS, pins.managementKubernetes.version);
  console.log(
    `Applying ${definitions.length} definitions, as the releases have them but for ${ipamPoolDefinitions().length} of the test environment`,
  );

  const names = lines(
    kubectl(
      DEFINITIONS,
      ["apply", "--server-side", "--field-manager", FIELD_MANAGER, "--output", "name", "--filename", "-"],
      { input: definitions.join("---\n"), timeout: 5 * 60_000 },
    ),
  );

  ensure(names.length === definitions.length, `kubectl applied ${names.length} of ${definitions.length} definitions`);
  kubectl(DEFINITIONS, ["wait", ...names, "--for", "condition=Established", "--timeout", "180s"], {
    timeout: 4 * 60_000,
  });
  console.log(
    `${names.length} definitions are Established: kubeconfig ${DEFINITIONS.kubeconfig}, context ${DEFINITIONS.context}`,
  );
}

// The cluster with no definition of Cluster API, at the version of Kubernetes of the cluster of the definitions, with
// nothing applied to it (SPEC-0006, P18).
function upBare(): void {
  const { pins, workflow } = readPins(ROOT);

  preflight(workflow, pins.managementKubernetes.version, { processors: 2, memoryGiB: 2 });
  ensureKindCluster(BARE, pins.managementKubernetes.version);
  verifyTarget(BARE);
  console.log(
    `The cluster with no definition of Cluster API is up: kubeconfig ${BARE.kubeconfig}, context ${BARE.context}`,
  );
}

// helm for Linux on amd64, from its checked archive, written in the state folder; then checked against the version of
// the pins, which it reports.
async function helmBinary(pins: Pins): Promise<string> {
  const archive = filesOfTarball(await pinnedContent(helmArchive(pins, DOWNLOADS)));
  const content = archive.get("linux-amd64/helm");
  const binary = join(HELM, "bin", "helm");

  ensure(content, `The archive of helm ${pins.helm.version} has no linux-amd64/helm`);
  mkdirSync(join(HELM, "bin"), { recursive: true });
  writeFileSync(binary, content, { mode: 0o700 });
  chmodSync(binary, 0o700);

  const version = run(binary, ["version", "--template", "{{.Version}}"], {
    env: helmEnvironment(join(STATE, "no-kubeconfig")),
    quiet: true,
  }).trim();

  ensure(version === pins.helm.version, `The pinned helm reports ${version}, and the pins say ${pins.helm.version}`);
  return binary;
}

// The chart of Kamaji, written in the folder of the cluster of the captures from its files at the commit of its tag,
// each checked against its pin; then `helm dependency build`, which downloads kamaji-etcd at the version that its
// Chart.lock names from the repository that the lock names, whose archive is checked against its pin before the
// install (SPEC-0028, P3). Returns the folder of the chart.
async function kamajiChart(pins: Pins, binary: string): Promise<string> {
  const root = join(KAMAJI.folder, "kamaji");
  const chart = join(root, KAMAJI_CHART_FOLDER);
  const repository = "https://clastix.github.io/charts";

  rmSync(root, { recursive: true, force: true });
  for (const path of Object.keys(pins.kamaji.chart)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), await pinnedContent(kamajiChartFile(pins, DOWNLOADS, path)));
  }

  const env = helmEnvironment(join(STATE, "no-kubeconfig"));

  run(binary, ["repo", "add", "freelens-capi-kamaji", repository, "--force-update"], { env, quiet: true });
  run(binary, ["dependency", "build", chart, "--skip-refresh"], { env, quiet: true, timeout: 5 * 60_000 });

  const folder = join(chart, "charts");

  assertChartDependencies(
    new Map(readdirSync(folder).map((name) => [name, readFileSync(join(folder, name))])),
    kamajiEtcdChart(pins, DOWNLOADS),
  );
  return chart;
}

// The one address of the pool of MetalLB of the cluster of the captures, from the IPv4 subnet of the network of kind.
function kindNetworkAddress(): string {
  const subnets = JSON.parse(
    run("docker", ["network", "inspect", "kind", "--format", "{{json .IPAM.Config}}"], { quiet: true }),
  ) as { Subnet?: string }[];
  const ipv4 = subnets.map((item) => item.Subnet ?? "").find((subnet) => /^\d+\.\d+\.\d+\.\d+\//.test(subnet));

  ensure(ipv4, "The network kind of Docker has no IPv4 subnet");
  return poolAddress(ipv4);
}

// The one address of the pool of MetalLB that `up-kamaji` made, read from the cluster of the captures.
function poolAddressOnCluster(): string {
  const pool = JSON.parse(
    kubectl(
      KAMAJI,
      ["get", "ipaddresspools.metallb.io", METALLB_POOL, "--namespace", METALLB_NAMESPACE, "--output", "json"],
      { quiet: true },
    ),
  ) as { spec?: { addresses?: string[] } };
  const [address] = pool.spec?.addresses ?? [];

  ensure(
    pool.spec?.addresses?.length === 1 && /^\d+\.\d+\.\d+\.\d+\/32$/.test(address),
    `The pool ${METALLB_POOL} of MetalLB does not hold one address: run pnpm e2e:cluster:up:kamaji`,
  );
  return address.replace(/\/32$/, "");
}

// Waits until every Deployment of a namespace of a tier is Available.
function deploymentsAvailable(target: Tier, namespace: string): void {
  kubectl(
    target,
    ["wait", "deployments", "--all", "--namespace", namespace, "--for", "condition=Available", "--timeout", "600s"],
    { timeout: 11 * 60_000 },
  );
}

// The cluster of the captures of SPEC-0028 (P2, P3), on Linux on amd64 alone: a kind cluster that mounts the socket of
// Docker; Cluster API at the release of the pins with the pinned clusterctl, the four providers of PROVIDERS, which
// bring cert-manager; MetalLB, with a pool of one address of the network of kind; Kamaji, with the pinned helm, from its
// chart at the commit of its tag, its telemetry disabled; then the Kamaji control plane provider with its gate
// SkipInfraClusterPatch, after Kamaji, so that it watches the TenantControlPlanes; and, before any worker joins a
// tenant, the setting of the kernel of the host that the workers need. Run again, it resumes.
async function upKamaji(): Promise<void> {
  assertCapturesHost(process.platform, process.arch);

  const { pins, workflow } = readPins(ROOT);
  const { version } = pins.clusterApi;

  preflight(workflow, pins.managementKubernetes.version, REAL_PROJECT_NEEDS);
  raiseInotifyLimits();
  setConntrackMax();
  await writeRepository(pins, { kamaji: true });

  const binary = await clusterctlBinary(pins);
  const helmBin = await helmBinary(pins);
  const chart = await kamajiChart(pins, helmBin);

  ensureKindCluster(KAMAJI, pins.managementKubernetes.version);

  const versions = { clusterApi: version, kamaji: pins.kamajiProvider.version };
  const before = kamajiProvidersAgainstPins(installedProviders(KAMAJI), versions);

  ensure(!before.other.length, `${before.other.join("; ")}: take the environment down first`);

  const missingCore = before.missing.filter((provider) => provider.name !== KAMAJI_PROVIDER.name);

  if (missingCore.length) {
    console.log(`Installing Cluster API ${version} with clusterctl, with ClusterTopology on`);
    clusterctl(binary, KAMAJI, initArguments(missingCore), { stream: true, timeout: 40 * 60_000 });
  }
  for (const namespace of new Set([
    "cert-manager",
    ...installedProviders(KAMAJI).map((item) => item.metadata.namespace),
  ])) {
    deploymentsAvailable(KAMAJI, namespace);
  }

  console.log(`Installing MetalLB ${pins.metallb.version}, with a pool of one address of the network of kind`);
  kubectl(KAMAJI, ["apply", "--server-side", "--field-manager", FIELD_MANAGER, "--filename", "-"], {
    input: (await pinnedContent(metallbManifest(pins, DOWNLOADS))).toString("utf8"),
    quiet: true,
    timeout: 5 * 60_000,
  });
  for (const workload of ["deployment/controller", "daemonset/speaker"]) {
    kubectl(KAMAJI, ["rollout", "status", workload, "--namespace", METALLB_NAMESPACE, "--timeout", "300s"], {
      timeout: 6 * 60_000,
    });
  }

  const pool = metallbPool(kindNetworkAddress());

  // The webhook of MetalLB answers a little after its Pods are ready.
  for (let attempt = 1; ; attempt++) {
    try {
      kubectl(KAMAJI, ["apply", "--server-side", "--field-manager", FIELD_MANAGER, "--filename", "-"], {
        input: pool,
        quiet: true,
      });
      break;
    } catch (error) {
      if (error instanceof TargetRefusal || attempt === 60) throw error;
      await delay(2_000);
    }
  }

  console.log(
    `Installing Kamaji ${pins.kamaji.version} with helm, from its chart at ${pins.kamaji.commit.slice(0, 12)}`,
  );
  helm(
    helmBin,
    KAMAJI,
    [
      ...["upgrade", "--install", "kamaji", chart, "--namespace", "kamaji-system", "--create-namespace"],
      ...["--set", `image.tag=${pins.kamaji.version}`, "--set", "image.pullPolicy=IfNotPresent"],
      ...["--set", "telemetry.disabled=true", "--set", "resources=null", "--wait", "--timeout", "10m"],
    ],
    { quiet: true, timeout: 12 * 60_000 },
  );
  deploymentsAvailable(KAMAJI, "kamaji-system");
  kubectl(
    KAMAJI,
    [
      ...["wait", "datastores.v1alpha1.kamaji.clastix.io/default", "--for", "jsonpath={.status.ready}=true"],
      ...["--timeout", "300s"],
    ],
    { timeout: 6 * 60_000 },
  );

  if (before.missing.some((provider) => provider.name === KAMAJI_PROVIDER.name)) {
    console.log(
      `Installing the Kamaji control plane provider ${pins.kamajiProvider.version}, with SkipInfraClusterPatch`,
    );
    clusterctl(
      binary,
      KAMAJI,
      [
        ...["init", "--control-plane", `${KAMAJI_PROVIDER.name}:${pins.kamajiProvider.version}`],
        ...["--wait-providers", "--wait-provider-timeout", "900"],
      ],
      { stream: true, timeout: 20 * 60_000, variables: { CACPPK_SKIP_INFRA_CLUSTER_PATCH: "true" } },
    );
  }
  // clusterctl returns before the image of the provider is pulled (L2).
  for (const namespace of new Set(installedProviders(KAMAJI).map((item) => item.metadata.namespace))) {
    deploymentsAvailable(KAMAJI, namespace);
  }

  const after = kamajiProvidersAgainstPins(installedProviders(KAMAJI), versions);

  ensure(
    !after.missing.length && !after.other.length,
    `The cluster of the captures does not run the providers of the pins: ${[...after.missing.map((provider) => `${provider.type} ${provider.name} is missing`), ...after.other].join("; ")}`,
  );
  console.log(`The cluster of the captures is up: kubeconfig ${KAMAJI.kubeconfig}, context ${KAMAJI.context}`);
}

// What `down` does to the system, apart from what it decides, so that its decisions can be tested.
export interface DownOperations {
  // Docker, before anything else: the local one, which runs Linux containers.
  localDocker(): void;
  kindClusters(): string[];
  // The ID of the control plane container of the kind cluster of that name, when Docker has one.
  nodeId(target: Tier): string | undefined;
  // The ID of its node that the scripts recorded when they created it.
  recordedNode(target: Tier): string | undefined;
  deleteCluster(target: Tier): void;
  workloadContainers(workload: WorkloadName): string[];
  removeContainers(ids: string[]): void;
  // Removes the folder of a tier from the state: its kubeconfig and the record of its node.
  forget(target: Tier): void;
  // Gives the host back the settings that the scripts changed for the cluster of a tier, as the state folder records
  // them: `net.netfilter.nf_conntrack_max` for the cluster of the captures (SPEC-0028, P2).
  restoreSettings(target: Tier): void;
  log(line: string): void;
}

// The cluster of the captures of SPEC-0028, for `down`: its tier and the workload clusters that it made (P2).
export interface CapturesTier {
  tier: Tier;
  workloads: readonly WorkloadName[];
}

// Takes the environment down. A kind cluster of the scripts is deleted only when its node is the container
// that the scripts recorded: a cluster of that name made by anyone else is left in place. The cluster of the
// real project goes first, so that no controller creates a node of a workload cluster again; then the
// containers of the workload clusters, only when this state folder records the cluster of the real project
// that created them; the other kind clusters of the scripts, such as the cluster with no definition of Cluster API, go
// with the cluster of the definitions, each on the same terms (SPEC-0006, P18). Every step is tried, what is left is
// checked, and a step that failed makes the command
// fail and keeps the state, so that the next run tries again. When Docker is not the local one or does not
// answer, or the kind clusters cannot be listed, nothing is deleted; the settings of the host that the cluster of the
// captures changed are given back all the same, since they delete nothing and reach no cluster (SPEC-0028, P2).
export function takeDown(
  operations: DownOperations,
  management: Tier,
  definitions: Tier,
  workloads: readonly WorkloadName[],
  captures?: CapturesTier,
  others: readonly Tier[] = [],
): void {
  const failures: string[] = [];
  const attempt = (what: string, action: () => void) => {
    try {
      action();
    } catch (error) {
      failures.push(`${what}: ${message(error)}`);
    }
  };
  // A stop before anything is deleted, with the settings of the host given back first.
  const stop = (what: string, error: unknown): Error => {
    if (captures) {
      attempt(`giving back the settings of the host of ${captures.tier.name}`, () =>
        operations.restoreSettings(captures.tier),
      );
    }
    return new Error(`${what}, and nothing was deleted: ${[message(error), ...failures].join("; ")}`);
  };
  let clusters: string[];

  try {
    operations.localDocker();
  } catch (error) {
    throw stop("Docker is not the local one, or does not answer", error);
  }
  try {
    clusters = operations.kindClusters();
  } catch (error) {
    throw stop("The kind clusters could not be listed", error);
  }

  const managed = operations.recordedNode(management) !== undefined;
  // The containers of the workload clusters of the cluster of the captures, which its own development provider made,
  // are deleted only when this state folder records that cluster, as those of the real project.
  const captured = captures !== undefined && operations.recordedNode(captures.tier) !== undefined;
  const deleted: string[] = [];

  for (const target of [management, ...(captures ? [captures.tier] : []), definitions, ...others]) {
    attempt(`deleting the kind cluster ${target.name}`, () => {
      if (!clusters.includes(target.name)) return;

      const recorded = operations.recordedNode(target);

      ensure(
        recorded !== undefined && operations.nodeId(target) === recorded,
        `it is not the kind cluster that the scripts created from this state folder, and is left in place. If it is yours, delete it with kind delete cluster --name ${target.name}`,
      );
      operations.log(`Deleting the kind cluster ${target.name}`);
      operations.deleteCluster(target);
      deleted.push(target.name);
    });
  }
  for (const workload of workloads) {
    attempt(`deleting the containers of ${workload.name}`, () => {
      const ids = operations.workloadContainers(workload);

      if (!ids.length) return;
      ensure(
        managed,
        "this state folder has no record of the cluster of the real project that created them, and they are left in place",
      );
      operations.log(`Deleting the ${ids.length} containers of the workload cluster ${workload.name}`);
      operations.removeContainers(ids);
    });
  }
  for (const workload of captures?.workloads ?? []) {
    attempt(`deleting the containers of ${workload.name}`, () => {
      const ids = operations.workloadContainers(workload);

      if (!ids.length) return;
      ensure(
        captured,
        "this state folder has no record of the cluster of the captures that created them, and they are left in place",
      );
      operations.log(`Deleting the ${ids.length} containers of the workload cluster ${workload.name}`);
      operations.removeContainers(ids);
    });
  }
  if (captures) {
    attempt(`giving back the settings of the host of ${captures.tier.name}`, () =>
      operations.restoreSettings(captures.tier),
    );
  }
  attempt("checking what is left", () => {
    const left = operations.kindClusters().filter((name) => deleted.includes(name));
    const containers = [...(managed ? workloads : []), ...(captured ? (captures?.workloads ?? []) : [])].flatMap(
      (workload) => operations.workloadContainers(workload),
    );

    ensure(!left.length, `kind still lists ${left.join(", ")}`);
    ensure(!containers.length, `${containers.length} containers of the workload clusters are left`);
  });
  if (failures.length) {
    throw new Error(`The environment was not taken down:\n- ${failures.join("\n- ")}`);
  }
  operations.forget(management);
  if (captures) operations.forget(captures.tier);
  operations.forget(definitions);
  for (const target of others) operations.forget(target);
  operations.log("Nothing of the test environment is left: no kind cluster and no container of its own");
}

function down(): void {
  takeDown(
    {
      localDocker,
      kindClusters,
      nodeId,
      recordedNode,
      deleteCluster: (target) =>
        run("kind", ["delete", "cluster", "--name", target.name, "--kubeconfig", target.kubeconfig], {
          timeout: 5 * 60_000,
        }),
      workloadContainers,
      removeContainers: (ids) =>
        run("docker", ["rm", "--force", "--volumes", ...ids], { quiet: true, timeout: 5 * 60_000 }),
      forget: (target) => rmSync(target.folder, { recursive: true, force: true }),
      restoreSettings: (target) => {
        if (target.name === KAMAJI.name) restoreConntrackMax(CONNTRACK_HOST);
      },
      log: (line) => console.log(line),
    },
    MANAGEMENT,
    DEFINITIONS,
    DOWN_WORKLOADS,
    { tier: KAMAJI, workloads: KAMAJI_WORKLOADS },
    [BARE],
  );
}

// What the demo is, and how to open it in Freelens.
function demo(): void {
  const clusters = lines(
    kubectl(MANAGEMENT, ["get", "clusters.v1beta2.cluster.x-k8s.io", "--namespace", NAMESPACE, "--output", "name"]),
  );

  ensure(clusters.length, `The demo cluster has no workload cluster: run pnpm demo:up`);
  console.log(
    [
      "",
      `The demo cluster is ${MANAGEMENT.context}, with Cluster API and the workload clusters ${WORKLOADS.map((workload) => workload.name).join(" and ")}.`,
      `In Freelens, add its kubeconfig in Kubeconfig Syncs of the Kubernetes preferences, then open ${MANAGEMENT.context} from the catalog:`,
      "",
      `  ${MANAGEMENT.kubeconfig}`,
      "",
      "The load balancers of the workload clusters publish their API servers on every address of this machine: keep the demo down on a network you do not trust.",
      "Take it down with pnpm demo:down.",
    ].join("\n"),
  );
}

// Downloads every pinned file from its source, not from the cache, and checks it against its pin, with no
// cluster; then, when every file matches, the release and the commit that the clusterctl of this system
// reports. Every file that does not match is reported, with its digest.
async function checkPins(): Promise<void> {
  const { pins } = readPins(ROOT);
  const files = everyPinnedFile(pins, DOWNLOADS);
  const failures: string[] = [];

  for (const file of files) {
    try {
      await pinnedContent(file, { fresh: true });
      console.log(`Matches its pin: ${file.name}`);
    } catch (error) {
      failures.push(message(error));
      console.log(`Does not match its pin: ${file.name}`);
    }
  }
  ensure(
    !failures.length,
    `${failures.length} of the ${files.length} pinned files do not match their pins:\n- ${failures.join("\n- ")}`,
  );
  await writeRepository(pins);
  await clusterctlBinary(pins);
  console.log(
    `The ${files.length} pinned files match their pins, and clusterctl reports ${pins.clusterApi.version} at ${pins.clusterApi.commit}`,
  );
}

// How many captures of the fixtures run at a time, each with a workload cluster of its own.
const CAPTURES_AT_ONCE = 3;

function list(items: readonly unknown[]): string {
  return JSON.stringify({ apiVersion: "v1", kind: "List", items });
}

// A time as Kubernetes writes it, in whole seconds.
function now(): string {
  return `${new Date().toISOString().slice(0, 19)}Z`;
}

// The resource of an object, as kubectl takes it: its kind, its version and its group.
function resourceOf(object: { apiVersion: string; kind: string }): string {
  const [group, version] = object.apiVersion.includes("/") ? object.apiVersion.split("/") : ["", object.apiVersion];

  return `${object.kind.toLowerCase()}.${version}.${group}`;
}

function folderOf(state: { name: string }): string {
  return join(ROOT, FIXTURES_FOLDER, state.name);
}

// Runs an action for each item, at most `limit` at a time.
async function inParallel<Item>(items: readonly Item[], limit: number, action: (item: Item) => Promise<void>) {
  const queue = [...items];

  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await action(item);
    }),
  );
}

// Writes the fixture set of a state from its capture: every object cleaned, in the namespace of the state, with
// every owner in the set, no time inside a text, and a generation that the first tier can give it, in files
// that read back as the objects, with the README that `readme` writes of them. The folder and its files get the modes
// of a checkout, 755 and 644, and not those of the private umask of the scripts. Returns the files it wrote.
function writeFixtureSet(
  state: { name: string; namespace: string },
  captured: Captured,
  readme: (objects: readonly KubeObject[], leftOut: readonly string[], files: ReadonlyMap<string, string>) => string,
): Map<string, string> {
  const seconds = secondsBetween(captured.capturedAt, CAPTURE_TIME);
  const leftOut = new Set<string>();
  const objects = captured.objects.map((read) => {
    ensure(read.metadata.namespace === state.namespace, `${objectKey(read)} is not in the namespace of ${state.name}`);

    const { object, leftOut: paths } = cleanObject(read, seconds);
    const inside = timesInsideText(object);

    ensure(!inside.length, `${objectKey(object)} holds a time inside a text, at ${inside.join(", ")}`);
    for (const path of paths) leftOut.add(`${object.kind} ${path.replace(/\[\d+\]/g, "[]")}`);
    return object;
  });

  ensure(objects.length, `${state.name} has no object`);
  creationLevels(objects);
  // A set that the first tier would refuse fails here, and not at its first apply.
  for (const object of objects) applyPlan(object, 0);

  const files = fixtureFiles(objects);

  for (const [file, text] of files) {
    const written = inNameOrder(objects.filter((object) => fileOf(object) === file));
    const read = parseDocuments(text);

    ensure(
      read.length === written.length && written.every((object, index) => !differences(object, read[index]).length),
      `${file} of ${state.name} does not read back as its objects`,
    );
  }

  const folder = folderOf(state);
  const written = new Map([...files, ["README.md", readme(objects, [...leftOut].sort(), files)]]);

  mkdirSync(folder, { recursive: true });
  for (const file of readdirSync(folder)) {
    if (file.endsWith(".yaml") && !file.startsWith(".")) rmSync(join(folder, file));
  }
  for (const [file, text] of written) {
    writeFileSync(join(folder, file), text);
    chmodSync(join(folder, file), 0o644);
  }
  chmodSync(folder, 0o755);
  console.log(
    `${state.namespace}: wrote ${objects.length} objects in ${files.size} files to ${FIXTURES_FOLDER}/${state.name}`,
  );
  return written;
}

// Removes the workload cluster of a capture and its namespace, letting its deletion go first: a paused Cluster
// resumed, the hooks of the scripts removed from its Machines, and the finalizer of the scripts from any object that
// holds it, as the KamajiControlPlane of `kamaji-deleting` (SPEC-0028, P5). It waits without holding the process, so
// that the captures that run beside it go on.
export async function removeCapture(project: NamespaceReader, namespace: string): Promise<void> {
  const exists = () =>
    project.kubectl(["get", "namespace", namespace, "--ignore-not-found", "--output", "name"]).trim() !== "";
  const gone = async (what: string, check: () => boolean, minutes: number) => {
    const deadline = Date.now() + minutes * 60_000;

    while (!check()) {
      ensure(Date.now() < deadline, `${namespace}: ${what} did not go within ${minutes} minutes`);
      await (project.pause ?? delay)(5_000);
    }
  };

  if (!exists()) return;

  const objects = readNamespace(project.kubectl, namespace, project.resources);

  for (const object of objects.filter((item) => item.metadata.finalizers?.includes(FIXTURE_FINALIZER))) {
    project.kubectl([
      ...["patch", resourceOf(object), object.metadata.name, "--namespace", namespace, "--type", "merge"],
      ...[
        "--patch",
        JSON.stringify({
          metadata: { finalizers: object.metadata.finalizers?.filter((item) => item !== FIXTURE_FINALIZER) },
        }),
      ],
    ]);
  }

  for (const cluster of objects.filter((object) => object.kind === "Cluster" && object.spec?.paused)) {
    project.kubectl([
      ...["patch", resourceOf(cluster), cluster.metadata.name, "--namespace", namespace],
      ...["--type", "merge", "--patch", JSON.stringify({ spec: { paused: null } })],
    ]);
  }
  for (const machine of objects.filter((object) => object.kind === "Machine")) {
    const hooks = [PRE_DRAIN_HOOK, PRE_TERMINATE_HOOK].filter(
      (hook) => machine.metadata.annotations?.[hook] !== undefined,
    );

    if (hooks.length) {
      project.kubectl([
        ...["annotate", resourceOf(machine), machine.metadata.name, "--namespace", namespace],
        ...hooks.map((hook) => `${hook}-`),
      ]);
    }
  }
  console.log(`${namespace}: deleting the workload cluster and its namespace`);
  project.kubectl(["delete", "clusters.v1beta2.cluster.x-k8s.io", "--all", "--namespace", namespace, "--wait=false"]);
  await gone(
    "the workload cluster",
    () => !readNamespace(project.kubectl, namespace, project.resources).some((object) => object.kind === "Cluster"),
    15,
  );
  project.kubectl(["delete", "namespace", namespace, "--wait=false"]);
  await gone("the namespace", () => !exists(), 10);
}

// What a capture reads the namespaces of a tier with: kubectl on that tier, and the kinds that the scripts read there,
// which are those of the tier, never those of another cluster (SPEC-0028, P6).
export function namespaceReader(target: Tier): NamespaceReader {
  return {
    kubectl: (args, options = {}) => kubectl(target, args, { quiet: true, ...options }),
    resources: target.resources,
    log: (line) => console.log(line),
  };
}

// The cluster of the real project for the commands that make workload clusters on it beside those of `up`, `capture` and
// `upgrade`, after the checks of the machine, of the target, and of its providers against the pins: a target that is not
// that of the scripts is refused before any write, and before any read of the workload clusters.
async function checkedRealProject(): Promise<RealProject> {
  const { pins, workflow } = readPins(ROOT);
  const { version, workloadKubernetesVersion, workloadKubernetesUpgradeFrom } = pins.clusterApi;

  // The workload clusters that they make need what those of `up` need, the limits of inotify above all,
  // which a Linux system sets back to its own at every boot.
  preflight(workflow, pins.managementKubernetes.version, REAL_PROJECT_NEEDS);
  raiseInotifyLimits();
  verifyTarget(MANAGEMENT);
  assertRealProjectProviders(pins);
  await writeRepository(pins);

  const binary = await clusterctlBinary(pins);
  const kindnet = kindnetManifest(
    (await pinnedContent(sourceFile(pins, DOWNLOADS, "test/e2e/data/cni/kindnet/kindnet.yaml"))).toString("utf8"),
  );
  return {
    ...namespaceReader(MANAGEMENT),
    apply: (manifest, manager = FIELD_MANAGER) => {
      kubectl(MANAGEMENT, ["apply", "--server-side", "--field-manager", manager, "--filename", "-"], {
        input: manifest,
        quiet: true,
      });
    },
    clusterctl: (args) => clusterctl(binary, MANAGEMENT, args, { quiet: true }),
    generate: (cluster) =>
      clusterctl(
        binary,
        MANAGEMENT,
        [
          ...["generate", "cluster", cluster.name, "--flavor", cluster.flavor],
          ...["--infrastructure", `docker:${version}`, "--kubernetes-version", cluster.kubernetesVersion],
          ...["--control-plane-machine-count", String(cluster.controlPlane)],
          ...["--worker-machine-count", String(cluster.workers), "--target-namespace", cluster.namespace],
        ],
        { quiet: true },
      ),
    kindnet: (namespace) => kindnetResources(kindnet, namespace),
    kubernetesVersion: workloadKubernetesVersion,
    upgradeFromKubernetesVersion: workloadKubernetesUpgradeFrom,
    clusterApiVersion: version,
  };
}

// Brings workload clusters of the real project into the states of the fixtures, at most CAPTURES_AT_ONCE at a
// time, each in its own namespace, writes the objects of each one into its fixture set, and deletes them. A
// capture that fails is reported after the others, and makes the command fail; its fixture set stays as it
// was.
async function capture(states: readonly SetState[]): Promise<void> {
  const { version, workloadKubernetesVersion, workloadKubernetesUpgradeFrom } = readPins(ROOT).pins.clusterApi;
  const project = await checkedRealProject();
  const failures: string[] = [];

  // The states of the captures of Kamaji are captured by capture-kamaji alone, on the cluster of the captures.
  console.log(CAPTURE_LEAVES_OUT);

  await inParallel(states, CAPTURES_AT_ONCE, async (state) => {
    ensure(!isKamajiState(state), `${state.name} is a state of the captures of Kamaji, which capture-kamaji takes`);

    const { capture: run } = state;

    ensure(run, `${state.name} is written by hand`);
    try {
      await removeCapture(project, state.namespace);
      console.log(`${state.namespace}: capturing ${state.name}`);

      const readmeVersions: ReadmeVersions = {
        clusterApi: version,
        kubernetes: workloadKubernetesVersion,
        upgradeFrom: workloadKubernetesUpgradeFrom,
      };

      writeFixtureSet(state, await run(project, state.namespace), (objects, leftOut) =>
        fixtureReadme(state, objects, leftOut, readmeVersions),
      );
    } catch (error) {
      failures.push(`${state.name}: ${message(error)}`);
      console.error(`${state.namespace}: the capture failed: ${message(error)}`);
    } finally {
      try {
        await removeCapture(project, state.namespace);
      } catch (error) {
        failures.push(`${state.name}, removing its workload cluster: ${message(error)}`);
      }
    }
  });
  ensure(!failures.length, `${failures.length} of ${states.length} captures failed:\n- ${failures.join("\n- ")}`);
}

// The Deployments of the Kamaji control plane provider that the capture starts again, from what
// `kubectl get --output name` lists by the label of the provider: at least one, since a provider that was not started
// again may watch no TenantControlPlane (K8), and the capture of `kamaji-scaling` would then fail at its deadline with
// a message that says nothing of it.
export function providerDeployments(output: string): string[] {
  const deployments = lines(output);

  ensure(
    deployments.length,
    `The cluster of the captures has no Deployment of the Kamaji control plane provider with the label cluster.x-k8s.io/provider=${KAMAJI_PROVIDER.label}: take the environment down, and bring it up again`,
  );
  return deployments;
}

// The controllers of the cluster of the captures, before any capture, which a restart of its node, as of the machine
// that runs it, starts again (SPEC-0028, P5): every Deployment of their namespaces Available; the Kamaji control plane
// provider started again once the cluster serves TenantControlPlanes, since it asks the discovery once, as it starts,
// whether to watch them (K8), and a restart of the node can start it before the API server serves them again; then
// the webhooks answering a server-side dry run of the objects of a Cluster of Kamaji, which stores nothing, ten minutes
// at most.
async function controllersAnswer(pins: Pins): Promise<void> {
  const installed = installedProviders(KAMAJI);
  const namespaces = new Set([
    "cert-manager",
    METALLB_NAMESPACE,
    "kamaji-system",
    ...installed.map((item) => item.metadata.namespace),
  ]);

  for (const namespace of namespaces) deploymentsAvailable(KAMAJI, namespace);
  for (let attempt = 1; ; attempt++) {
    try {
      kubectl(
        KAMAJI,
        ["get", "tenantcontrolplanes.v1alpha1.kamaji.clastix.io", "--all-namespaces", "--output", "name"],
        {
          quiet: true,
        },
      );
      break;
    } catch (error) {
      if (error instanceof TargetRefusal || attempt === 60) throw error;
      await delay(5_000);
    }
  }

  const provider = installed.find(
    (item) => item.type === KAMAJI_PROVIDER.type && item.providerName === KAMAJI_PROVIDER.name,
  );

  ensure(provider, "The cluster of the captures has no Kamaji control plane provider: run pnpm e2e:cluster:up:kamaji");
  for (const deployment of providerDeployments(
    kubectl(KAMAJI, [
      ...["get", "deployments", "--namespace", provider.metadata.namespace],
      ...["--selector", `cluster.x-k8s.io/provider=${KAMAJI_PROVIDER.label}`, "--output", "name"],
    ]),
  )) {
    console.log(`Starting ${deployment} again, so that it watches the TenantControlPlanes`);
    kubectl(KAMAJI, ["rollout", "restart", deployment, "--namespace", provider.metadata.namespace]);
    kubectl(
      KAMAJI,
      ["rollout", "status", deployment, "--namespace", provider.metadata.namespace, "--timeout", "300s"],
      {
        timeout: 6 * 60_000,
      },
    );
  }

  const objects = list(
    kamajiCluster("freelens-capi-kamaji-webhooks", "default", {
      version: pins.clusterApi.workloadKubernetesUpgradeFrom,
      address: "192.0.2.1",
      worker: true,
    }),
  );
  const deadline = Date.now() + 10 * 60_000;

  for (;;) {
    try {
      kubectl(KAMAJI, ["create", "--dry-run=server", "--output", "name", "--filename", "-"], {
        input: objects,
        quiet: true,
      });
      return;
    } catch (error) {
      if (error instanceof TargetRefusal || Date.now() > deadline) throw error;
      console.log(`Waiting for the webhooks of the cluster of the captures to answer: ${message(error).slice(0, 200)}`);
      await delay(10_000);
    }
  }
}

// The namespaces that the capture of a Kamaji state removes before and after it: its own, and that of its helper
// Cluster, which it deletes with the Cluster of the state (SPEC-0028, P5).
export function captureNamespaces(state: KamajiState): string[] {
  return [state.namespace, ...(state.helper ? [state.helper] : [])];
}

// What `capture` says of the states that it leaves out, which `capture-kamaji` takes (SPEC-0028, P7).
export const CAPTURE_LEAVES_OUT = `The states of the captures of Kamaji, ${KAMAJI_STATES.map((state) => state.name).join(", ")}, are left out: pnpm e2e:fixtures:capture:kamaji captures them, on the cluster of the captures`;

// Brings workload clusters of the cluster of the captures into the states of the Kamaji captures (SPEC-0028, P5 to P7),
// one at a time, since the pool of MetalLB has one address, each in its own namespace, with its helper Cluster for
// `kamaji-provisioning`, writes the objects of each one into its fixture set, with the SHA-256 of each YAML file in its
// README and of every file of the set in the log, and deletes them. It refuses a cluster of the captures whose
// providers are not those of the pins, at their releases, and nothing else. A capture that fails is reported after the
// others, and makes the command fail; its fixture set stays as it was.
async function captureKamaji(states: readonly KamajiState[]): Promise<void> {
  assertCapturesHost(process.platform, process.arch);

  const { pins, workflow } = readPins(ROOT);
  const { version, workloadKubernetesVersion, workloadKubernetesUpgradeFrom } = pins.clusterApi;

  preflight(workflow, pins.managementKubernetes.version, REAL_PROJECT_NEEDS);
  // The cluster of the captures and its providers first: the host is changed only for a cluster that the captures can
  // run on.
  verifyTarget(KAMAJI);

  const { missing, other } = kamajiProvidersAgainstPins(installedProviders(KAMAJI), {
    clusterApi: version,
    kamaji: pins.kamajiProvider.version,
  });

  ensure(
    !missing.length,
    `The cluster of the captures lacks ${missing.map((provider) => `${provider.type} ${provider.name}`).join(", ")}: run pnpm e2e:cluster:up:kamaji first`,
  );
  ensure(!other.length, `${other.join("; ")}: take the environment down, and bring it up again`);
  raiseInotifyLimits();
  setConntrackMax();
  await controllersAnswer(pins);
  await writeRepository(pins, { kamaji: true });

  const binary = await clusterctlBinary(pins);
  const kindnet = kindnetManifest(
    (await pinnedContent(sourceFile(pins, DOWNLOADS, "test/e2e/data/cni/kindnet/kindnet.yaml"))).toString("utf8"),
  );
  const versions: KamajiVersions = {
    clusterApi: version,
    provider: pins.kamajiProvider.version,
    kamaji: pins.kamaji.version,
    tenant: workloadKubernetesUpgradeFrom,
    upgradeTo: workloadKubernetesVersion,
    refused: nextMinor(workloadKubernetesVersion),
  };
  const project: KamajiProject = {
    ...namespaceReader(KAMAJI),
    apply: (manifest) => {
      kubectl(KAMAJI, ["apply", "--server-side", "--field-manager", FIELD_MANAGER, "--filename", "-"], {
        input: manifest,
        quiet: true,
      });
    },
    kindnet: (namespace) => kindnetResources(kindnet, namespace),
    address: poolAddressOnCluster(),
    describe: (namespace) =>
      clusterctl(binary, KAMAJI, ["describe", "cluster", namespace, "--namespace", namespace], { quiet: true }),
    versions,
  };
  const failures: string[] = [];

  // The captures run one at a time, the pool of MetalLB having one address: the workload clusters of every Kamaji state
  // and of the helper, which a run that was stopped can leave, holding that address, go before the first.
  for (const workload of KAMAJI_WORKLOADS) await removeCapture(project, workload.name);
  for (const state of states) {
    const namespaces = captureNamespaces(state);

    try {
      for (const namespace of namespaces) await removeCapture(project, namespace);
      console.log(`${state.namespace}: capturing ${state.name}`);

      const captured = await state.capture(project, state.namespace);

      ensure(captured.described, `${state.namespace}: clusterctl did not describe the Cluster`);

      const row = describedClusterRow(captured.described, state.namespace, state.namespace);
      const written = writeFixtureSet(state, captured, (objects, leftOut, files) =>
        kamajiReadme(state, objects, leftOut, { versions, run: undefined, row, files }),
      );

      for (const line of digestLines(state, written)) console.log(line);
    } catch (error) {
      failures.push(`${state.name}: ${message(error)}`);
      console.error(`${state.namespace}: the capture failed: ${message(error)}`);
    } finally {
      for (const namespace of namespaces) {
        try {
          await removeCapture(project, namespace);
        } catch (error) {
          failures.push(`${state.name}, removing the workload cluster of ${namespace}: ${message(error)}`);
        }
      }
    }
  }
  ensure(!failures.length, `${failures.length} of ${states.length} captures failed:\n- ${failures.join("\n- ")}`);
}

// A session of a test on a tier: kubectl on its cluster, through the kubeconfig of the scripts, with the target checked
// before every request, as every command of the scripts checks it, so that a test refuses any other cluster and writes
// to this one alone.
export interface TierSession {
  // kubectl on the cluster of the tier, and its output. A failure throws, with the last lines of its error.
  kubectl(args: string[], options?: { input?: string; timeout?: number }): string;
  // A server-side apply of the objects of a manifest, by the field manager of the scripts, and the names of the objects
  // applied, as `kind.group/name`.
  apply(manifest: string): string[];
  // Releases the lock of the state folder, and fails when the kubeconfig of the user changed meanwhile.
  close(): void;
}

// The cluster of the real project, as a test of the real tier reaches it (docs/development/TESTING.md, "Tests of the
// real tier").
export interface RealProjectSession extends TierSession {
  // The ConfigMap with kindnet and the ClusterResourceSet that applies it, for a namespace.
  kindnet(namespace: string): string;
  // The version of Kubernetes of the workload clusters, from the pins.
  kubernetesVersion: string;
  // What `clusterctl describe cluster` prints of a workload cluster of the namespace of the workload clusters of `up`,
  // with the pinned clusterctl, which checks for no newer clusterctl (SPEC-0001, R4.9), and the flags given: the tool
  // of the project, which the sessions of the real tier compare the view with (SPEC-0004, "With the real project";
  // SPEC-0005, "With the real project").
  describeCluster(name: string, flags?: readonly string[]): Promise<string>;
  // Starts a rollout of a MachineDeployment of that namespace with `clusterctl alpha rollout restart`, with the pinned
  // clusterctl, which writes `spec.rollout.after` of it (SPEC-0001, R4.66), as the capture of `rolling-out` does: its
  // controller then replaces every Machine of it (SPEC-0009, "With the real project").
  restartRollout(machineDeployment: string): Promise<void>;
  // What `clusterctl upgrade plan` prints on its standard output, with the pinned clusterctl and the configuration of
  // the scripts, from their local repository, with no network, writing nothing (SPEC-0006, "With the real project", 1;
  // H21): the table of the providers that the session of the overview compares its part of the providers with.
  upgradePlan(): Promise<string>;
  // The pinned files of S6 (SPEC-0004, P29), each checked against its pin: the package of the Sveltos extension, with
  // its file name and its SHA-256, and the definitions of the chart of Sveltos, each as its text.
  sveltos(): Promise<{
    extension: { file: string; content: Buffer; sha256: string };
    definitions: string[];
  }>;
}

// The cluster of the definitions, as a test in Freelens that writes to it reaches it: the restricted session of
// SPEC-0004, which makes a second identity there (P23).
export interface DefinitionsSession extends TierSession {
  // kubectl as another user, through the impersonation that the kubeconfig of the scripts may do, whose answer is
  // returned whether it succeeded or not: whether the cluster allows a request to that user, and the message of its
  // refusal, as the cluster gives it.
  impersonate(user: string, args: string[]): { status: number; stdout: string; stderr: string };
  // The API server of the kubeconfig of the scripts and the authority that kind generated for it, for the kubeconfig
  // of a second identity on the same cluster.
  apiServer(): { server: string; certificateAuthorityData: string };
  // The pinned package of the Kamaji extension (SPEC-0028, P18), checked against its pin, with its file name and its
  // SHA-256, for the session that installs it next to this extension.
  kamajiExtension(): Promise<{ file: string; content: Buffer; sha256: string }>;
}

// What a session of a test holds beside its tier: the lock of the state folder, and the kubeconfig files of the user,
// which it compares when it closes.
type Opened<Session> = Omit<Session, "close">;

// Opens a tier for a test as a command of the scripts runs: the private umask, the local Docker, then the state folder
// under the lock of the run, which `close` releases, failing when the kubeconfig of the user changed meanwhile. It
// fails, holding nothing, when `open` does.
async function openTest<Session extends TierSession>(open: () => Promise<Opened<Session>>): Promise<Session> {
  process.umask(0o077);
  localDocker();
  preparePrivateFolder(STATE, ROOT);

  const files = kubeconfigFiles(process.env, homedir(), STATE);
  const before = fingerprints(files);
  const release = takeLock(STATE, process.pid, alive);

  try {
    const opened = await open();

    return {
      ...opened,
      close: () => {
        release();

        const changed = changedFiles(before, fingerprints(files));

        ensure(
          !changed.length,
          `The kubeconfig ${changed.join(", ")} changed during the run. The scripts never write it: check which program did`,
        );
      },
    } as Session;
  } catch (error) {
    release();
    throw error;
  }
}

// What `make` gives, made at the first call and kept once it succeeded: a call that fails keeps nothing, so that the
// next call makes it again, and a session that waits on it is not held by a failure that has passed.
export function onceItSucceeds<T>(make: () => Promise<T>): () => Promise<T> {
  let made: Promise<T> | undefined;

  return () => {
    made ??= make().catch((error: unknown) => {
      made = undefined;
      throw error;
    });
    return made;
  };
}

// kubectl and the server-side apply of a test on a tier.
function tierRequests(target: Tier): Omit<TierSession, "close"> {
  return {
    kubectl: (args, options = {}) => kubectl(target, args, { quiet: true, ...options }),
    apply: (manifest) =>
      lines(
        kubectl(
          target,
          ["apply", "--server-side", "--field-manager", FIELD_MANAGER, "--output", "name", "--filename", "-"],
          { input: manifest, quiet: true, timeout: 5 * 60_000 },
        ),
      ),
  };
}

// Opens the cluster of the real project for a test, as a command of the scripts opens it, and as a capture goes on,
// since a test makes workload clusters too: the tools, the limits of inotify, a real project with the providers of the
// pins and no other, and the files of the pins it uses, checked. It fails, holding nothing, when any of them is not
// so.
export async function openRealProject(): Promise<RealProjectSession> {
  const { pins, workflow } = readPins(ROOT);

  return openTest<RealProjectSession>(async () => {
    preflight(workflow, pins.managementKubernetes.version, REAL_PROJECT_NEEDS);
    raiseInotifyLimits();
    verifyTarget(MANAGEMENT);
    assertRealProjectProviders(pins);

    const kindnet = kindnetManifest(
      (await pinnedContent(sourceFile(pins, DOWNLOADS, "test/e2e/data/cni/kindnet/kindnet.yaml"))).toString("utf8"),
    );
    // clusterctl and its configuration, written from the checked files at the first describe, and again at the next
    // one when that failed.
    const binary = onceItSucceeds(() => writeRepository(pins).then(() => clusterctlBinary(pins)));

    return {
      ...tierRequests(MANAGEMENT),
      kindnet: (namespace) => kindnetResources(kindnet, namespace),
      kubernetesVersion: pins.clusterApi.workloadKubernetesVersion,
      describeCluster: async (name, flags = []) =>
        clusterctl(await binary(), MANAGEMENT, ["describe", "cluster", name, "--namespace", NAMESPACE, ...flags], {
          quiet: true,
        }),
      restartRollout: async (machineDeployment) => {
        clusterctl(
          await binary(),
          MANAGEMENT,
          ["alpha", "rollout", "restart", `machinedeployment/${machineDeployment}`, "--namespace", NAMESPACE],
          { quiet: true },
        );
      },
      upgradePlan: async () => clusterctl(await binary(), MANAGEMENT, ["upgrade", "plan"], { quiet: true }),
      sveltos: async () => {
        const extension = sveltosExtensionPackage(pins, DOWNLOADS);

        return {
          extension: {
            file: basename(extension.file),
            content: await pinnedContent(extension),
            sha256: extension.digest,
          },
          definitions: chartDefinitions(
            filesOfTarball(await pinnedContent(sveltosChart(pins, DOWNLOADS))),
            "projectsveltos",
          ),
        };
      },
    };
  });
}

// The workload cluster of `pnpm e2e:upgrade`, as the session of the actions on the real project makes and deletes it
// (SPEC-0025, "With the real project").
export interface UpgradeWorkload {
  // The versions that it is made at and that it is upgraded to, from the pins.
  readonly from: string;
  readonly to: string;
  // Makes it and waits until it is healthy, after the deletion of one that a run that was killed left.
  start(): Promise<void>;
  // Deletes it with its namespace, and waits until both are gone; nothing when there is none.
  end(): Promise<void>;
}

// That workload cluster for a test that has the cluster of the real project open (`openRealProject`), whose lock and
// whose checks of the machine hold for this too: the target and its providers are checked again, as before a capture.
export async function openUpgradeWorkload(
  open: () => Promise<RealProject> = checkedRealProject,
  make: (project: RealProject) => Promise<void> = startUpgrade,
  remove: (project: RealProject, namespace: string) => Promise<void> = removeCapture,
): Promise<UpgradeWorkload> {
  const project = await open();
  const end = () => remove(project, UPGRADE_NAMESPACE);

  return {
    from: project.upgradeFromKubernetesVersion,
    to: project.kubernetesVersion,
    start: async () => {
      await end();
      await make(project);
    },
    end,
  };
}

// Opens the cluster of the definitions for a test in Freelens that writes to it, as a command of the scripts opens
// it, with the target checked before every request. It fails, holding nothing, when the cluster is not the one that
// the scripts created.
export async function openDefinitions(): Promise<DefinitionsSession> {
  return openTest<DefinitionsSession>(async () => {
    verifyTarget(DEFINITIONS);

    return {
      ...tierRequests(DEFINITIONS),
      impersonate: (user, args) => {
        verifyTarget(DEFINITIONS);

        const result = spawnSync("kubectl", kubectlArguments(DEFINITIONS, [...args, "--as", user]), {
          env: environment(DEFINITIONS.kubeconfig),
          encoding: "utf8",
          timeout: 2 * 60_000,
          maxBuffer: 64 * 1024 * 1024,
        });

        if (result.error)
          throw new CommandFailure(`kubectl ${args[0] ?? ""} did not complete: ${result.error.message}`);
        return { status: result.status ?? 1, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
      },
      apiServer: () => {
        const facts = targetFacts(DEFINITIONS);

        checkTarget(DEFINITIONS, facts);

        const [cluster] = (facts.config as { clusters: { cluster: Record<string, string> }[] }).clusters;

        return {
          server: cluster.cluster.server,
          certificateAuthorityData: cluster.cluster["certificate-authority-data"],
        };
      },
      kamajiExtension: async () => {
        const extension = kamajiExtensionPackage(readPins(ROOT).pins, DOWNLOADS);

        return { file: basename(extension.file), content: await pinnedContent(extension), sha256: extension.digest };
      },
    };
  });
}

// kubectl on the cluster of the definitions.
function definitions(args: string[], options: RunOptions = {}): string {
  return kubectl(DEFINITIONS, args, { quiet: true, ...options });
}

// kubectl on a tier, as a command and a session of a test run it, with the target checked before every request.
type TierKubectl = (args: string[], options?: { input?: string; timeout?: number }) => string;

// The kinds that the scripts read in a namespace of the cluster of the definitions, those of Kamaji among them
// (SPEC-0028, P6).
const DEFINITIONS_RESOURCES = DEFINITIONS.resources;

// Removes the objects of a namespace from the cluster of the definitions: every finalizer of their objects first,
// the one of the scripts and those of the project, which no controller removes there, those of Kamaji on a
// TenantControlPlane among them, then the namespace. The finalizers go in one run of kubectl, which patches each object
// of the list that it reads, its kind, its name and its namespace alone: a run for each object, with the check of the
// target before it, took about 0.14 s an object for the 608 of the large Cluster of the tree (SPEC-0005, P22), and more
// than 13 minutes for the 3,200 of the large management cluster, which the first run of its session did not end
// (SPEC-0006, "Notes and deviations", the fix round of the fourth pull request). Its limit is about twice what the 3,200
// took a run each at 0.14 s, 7.5 minutes, since one run spends no start of kubectl on each object.
function removeNamespaceObjects(run: TierKubectl, namespace: string): void {
  if (!run(["get", "namespace", namespace, "--ignore-not-found", "--output", "name"]).trim()) return;

  const held = readNamespace(run, namespace, DEFINITIONS_RESOURCES)
    .filter((object) => (object.metadata.finalizers?.length ?? 0) > 0)
    .map((object) => ({
      apiVersion: object.apiVersion,
      kind: object.kind,
      metadata: { name: object.metadata.name, namespace },
    }));

  if (held.length > 0) {
    run(
      [
        ...["patch", "--filename", "-", "--type", "merge"],
        ...["--patch", JSON.stringify({ metadata: { finalizers: null } })],
      ],
      { input: JSON.stringify({ apiVersion: "v1", kind: "List", items: held }), timeout: 15 * 60_000 },
    );
  }
  run(["delete", "namespace", namespace, "--wait", "--timeout", "300s"], { timeout: 6 * 60_000 });
}

// Removes the ExtensionConfigs of the fixtures, by their names and never by their kind alone: another ExtensionConfig of
// the cluster is not of the scripts. They have no namespace that would take them with it (SPEC-0015, P15).
export function removeExtensionConfigs(run: TierKubectl, objects: readonly KubeObject[]): void {
  run([
    ...["delete", EXTENSION_CONFIG_RESOURCE, ...objects.map((object) => object.metadata.name)],
    ...["--ignore-not-found", "--wait", "--timeout", "60s"],
  ]);
}

// Applies the ExtensionConfigs of the fixtures in place of those that an earlier run left, their times moved to the
// moment of the run: the objects, then the status of each one through its subresource. `kubectl create` writes the last
// applied configuration of an object that comes with one again, from the object, with the text that `kubectl apply` gives
// it, which the file holds.
export function applyExtensionConfigs(run: TierKubectl, objects: readonly KubeObject[], runAt: string): void {
  const plans = objects.map((object) => applyPlan(object, secondsBetween(CAPTURE_TIME, runAt)));

  for (const plan of plans) {
    ensure(!plan.deleting, `${plan.key} is being deleted, which the scripts cannot give an ExtensionConfig`);
  }
  removeExtensionConfigs(run, objects);

  const created = new Map(
    printedObjects(
      run(["create", "--output", "json", "--filename", "-"], { input: list(plans.map((plan) => plan.create)) }),
    ).map((object) => [objectKey(object), object]),
  );
  const statuses = plans
    .filter((plan) => plan.status)
    .map((plan) => ({ ...created.get(plan.key), status: plan.status }));

  if (statuses.length) {
    run(["replace", "--subresource", "status", "--output", "name", "--filename", "-"], { input: list(statuses) });
  }
}

// The differences between the ExtensionConfigs of the fixtures and those of the cluster, read by their names.
export function checkExtensionConfigs(run: TierKubectl, objects: readonly KubeObject[], runAt: string): string[] {
  const text = run([
    ...["get", EXTENSION_CONFIG_RESOURCE, ...objects.map((object) => object.metadata.name)],
    ...["--ignore-not-found", "--output", "json"],
  ]);

  return extensionConfigDifferences(objects, printedObjects(text), secondsBetween(runAt, CAPTURE_TIME));
}

// The ExtensionConfigs that go with a state, those of the fixtures with the state that they name, none with another.
function extensionConfigsOf(state: SetState): KubeObject[] {
  return state.name === EXTENSION_CONFIGS_STATE ? readExtensionConfigs(join(ROOT, FIXTURES_FOLDER)) : [];
}

// Removes the fixtures of a state from the cluster of the definitions, with the ExtensionConfigs that go with it.
function removeFixtures(state: SetState): void {
  const extensions = extensionConfigsOf(state);

  if (extensions.length) removeExtensionConfigs(definitions, extensions);
  removeNamespaceObjects(definitions, state.namespace);
}

// Applies a set of objects to a namespace of the cluster of the definitions, in place of those it has, and returns
// the moment of the run, to which their times move: the objects first, owners before their dependents, each one given
// the identifiers of its owners; then the changes that give an object its generation; then the status of each one
// through the status subresource; then the deletion of each deleting object, which the finalizers hold.
function applyObjectsTo(run: TierKubectl, namespace: string, objects: readonly KubeObject[], what: string): string {
  for (const object of objects) {
    ensure(
      object.metadata.namespace === namespace,
      `${objectKey(object)} is not in ${namespace}, the namespace of ${what}`,
    );
  }
  removeNamespaceObjects(run, namespace);

  const runAt = now();
  const plans = objects.map((object) => applyPlan(object, secondsBetween(CAPTURE_TIME, runAt)));
  const identifiers = new Map<string, string>();

  run(["create", "namespace", namespace]);
  for (const level of creationLevels(plans.map((plan) => plan.create))) {
    const bodies = level.map((object) => ({
      ...object,
      metadata: {
        ...object.metadata,
        ownerReferences: object.metadata.ownerReferences?.map((owner) => ({
          ...owner,
          uid: identifiers.get(
            objectKey({
              apiVersion: owner.apiVersion,
              kind: owner.kind,
              metadata: { ...object.metadata, name: owner.name },
            }),
          ),
        })),
      },
    }));

    for (const created of printedObjects(
      run(["create", "--output", "json", "--filename", "-"], { input: list(bodies) }),
    )) {
      identifiers.set(objectKey(created), String(created.metadata.uid));
    }
  }
  for (const plan of plans) {
    for (const change of plan.changes) {
      run([
        ...["patch", resourceOf(plan.create), plan.create.metadata.name, "--namespace", namespace],
        ...["--type", "merge", "--patch", JSON.stringify(change)],
      ]);
    }
  }

  const current = new Map(
    readNamespace(run, namespace, DEFINITIONS_RESOURCES).map((object) => [objectKey(object), object]),
  );
  const statuses = plans
    .filter((plan) => plan.status)
    .map((plan) => ({ ...current.get(plan.key), status: plan.status }));

  if (statuses.length) {
    run(["replace", "--subresource", "status", "--output", "name", "--filename", "-"], {
      input: list(statuses),
      timeout: 5 * 60_000,
    });
  }
  for (const plan of plans.filter((item) => item.deleting)) {
    run([...["delete", resourceOf(plan.create), plan.create.metadata.name, "--namespace", namespace], "--wait=false"]);
  }
  console.log(`Applied the ${objects.length} objects of ${what} to ${DEFINITIONS.context}, in ${namespace}`);
  return runAt;
}

// Applies the fixtures of a state to the cluster of the definitions, in place of those it has, with the ExtensionConfigs
// that go with it once its namespace is there, and returns the moment of the run, to which their times move.
function applyFixtures(state: SetState): string {
  const runAt = applyObjectsTo(definitions, state.namespace, readFixtureSet(folderOf(state)), state.name);
  const extensions = extensionConfigsOf(state);

  if (extensions.length) {
    applyExtensionConfigs(definitions, extensions, runAt);
    console.log(`Applied the ${extensions.length} ExtensionConfigs of the fixtures to ${DEFINITIONS.context}`);
  }
  return runAt;
}

// The namespace of the second identity of the restricted session in Freelens, which holds its ServiceAccount
// (`integration/__tests__/restricted-access.ts`; SPEC-0004, P23).
export const IDENTITY_NAMESPACE = "freelens-capi-restricted";

// A namespace that a session of a test may fill with objects of its own on the cluster of the definitions: one of the
// scripts, `freelens-capi-` and a name; none of the states of the fixtures, whose objects it would replace; and not that
// of the second identity of the restricted session, whose ServiceAccount it would delete.
export function ownNamespaceProblem(namespace: string): string | undefined {
  if (!/^freelens-capi-[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(namespace) || namespace.length > 63) {
    return `${namespace} is not a namespace of the scripts, freelens-capi- and a name`;
  }
  if (namespace === IDENTITY_NAMESPACE) {
    return `${namespace} is the namespace of the second identity of the restricted session`;
  }
  const state = SET_STATES.find((each) => each.namespace === namespace);

  return state === undefined ? undefined : `${namespace} is the namespace of the fixtures of ${state.name}`;
}

// Applies the objects that a session of a test makes, such as the large Cluster of the session of the tree
// (SPEC-0005, P22), to a namespace of their own on the cluster of the definitions, as `pnpm e2e:fixtures:up` applies a
// state, with the target checked before every request, and returns the moment of the run, to which their times move.
// It refuses, before any request, a namespace that `ownNamespaceProblem` refuses, and an object in another namespace.
export function applyObjects(
  session: Pick<TierSession, "kubectl">,
  namespace: string,
  objects: readonly KubeObject[],
): string {
  const problem = ownNamespaceProblem(namespace);

  ensure(problem === undefined, `${problem}: the objects of a session go to a namespace of their own`);
  return applyObjectsTo(session.kubectl, namespace, objects, "a session");
}

// Removes what `applyObjects` applied: every finalizer of the objects of the namespace, then the namespace, waiting until
// it is gone. It refuses, before any request, a namespace that `ownNamespaceProblem` refuses.
export function removeObjects(session: Pick<TierSession, "kubectl">, namespace: string): void {
  const problem = ownNamespaceProblem(namespace);

  ensure(problem === undefined, `${problem}: the objects of a session go to a namespace of their own`);
  removeNamespaceObjects(session.kubectl, namespace);
}

// The round trip of a fixture set, which returns every problem that it found: the set applied to the cluster of the
// definitions, every object read back at the version of its file, cleaned as a capture is, and compared with its file;
// the times of creation and of deletion, which only the API server writes, apart. The set is removed after its check.
function checkFixtures(state: SetState): string[] {
  const problems: string[] = [];

  try {
    const runAt = applyFixtures(state);
    const read = readNamespace(definitions, state.namespace, DEFINITIONS_RESOURCES).map(
      (object) => cleanObject(object, secondsBetween(runAt, CAPTURE_TIME)).object,
    );
    const extensions = extensionConfigsOf(state);

    problems.push(
      ...roundTripDifferences(readFixtureSet(folderOf(state)), read),
      ...(extensions.length ? checkExtensionConfigs(definitions, extensions, runAt) : []),
    );
    if (!problems.length) console.log(`${state.name}: every object reads back as its file`);
  } catch (error) {
    problems.push(message(error));
  } finally {
    try {
      removeFixtures(state);
    } catch (error) {
      problems.push(`removing it: ${message(error)}`);
    }
  }
  return problems;
}

// What each command of the fixtures does on one state: it returns the problems that it found, or throws.
const ON_EACH_STATE = {
  "fixtures-up": (state: SetState): string[] => {
    applyFixtures(state);
    return [];
  },
  "fixtures-down": (state: SetState): string[] => {
    removeFixtures(state);
    return [];
  },
  "fixtures-check": checkFixtures,
};

// What the workers of a command of the fixtures share: the command, the names of its states, and how many of these were
// taken.
export interface FixturesWork {
  readonly command: keyof typeof ON_EACH_STATE;
  readonly states: readonly string[];
  readonly taken: SharedArrayBuffer;
}

// What one worker of a command of the fixtures does (`fixtures-worker.mts`): it takes the next state that no worker has
// taken, until none is left, and returns those that failed. One that fails does not stop the others.
export function workOnFixtures(
  { command, states, taken }: FixturesWork,
  onState: (state: SetState) => string[] = ON_EACH_STATE[command],
): SetFailure[] {
  const count = new Int32Array(taken);
  const failures: SetFailure[] = [];

  for (let index = Atomics.add(count, 0, 1); index < states.length; index = Atomics.add(count, 0, 1)) {
    let problems: string[];

    try {
      problems = statesOf([states[index]]).flatMap(onState);
    } catch (error) {
      problems = [message(error)];
    }
    if (problems.length) failures.push({ set: states[index], problems });
  }
  return failures;
}

// How many states a command of the fixtures works on at a time, each in a namespace of its own. The time goes in the
// runs of kubectl, which a worker waits for one by one, so there is a worker for each processor of a hosted runner.
const STATES_AT_ONCE = 4;

// Runs a command of the fixtures on its states, in workers of this process, which holds the lock of the state folder
// for them. Every state that failed is reported after the others, and makes the command fail.
async function onFixtures(command: FixturesWork["command"], states: readonly SetState[], failed: string) {
  const work: FixturesWork = {
    command,
    states: states.map((state) => state.name),
    taken: new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT),
  };

  verifyTarget(DEFINITIONS);

  const workers = await Promise.allSettled(
    Array.from({ length: Math.min(STATES_AT_ONCE, states.length) }, async (): Promise<SetFailure[]> => {
      const worker = new Worker(new URL("./fixtures-worker.mts", import.meta.url), { workerData: work });

      return (await once(worker, "message"))[0];
    }),
  );
  const failures = workers.flatMap((worker) => {
    if (worker.status === "rejected") throw worker.reason;
    return worker.value;
  });

  failures.sort((a, b) => work.states.indexOf(a.set) - work.states.indexOf(b.set));
  ensure(!failures.length, setFailuresMessage(failures, states.length, failed));
}

async function fixturesUp(states: readonly SetState[]): Promise<void> {
  await onFixtures("fixtures-up", states, "could not be applied");
}

async function fixturesDown(states: readonly SetState[]): Promise<void> {
  await onFixtures("fixtures-down", states, "could not be removed");
  console.log(`Removed the fixtures of ${states.map((state) => state.name).join(", ")} from ${DEFINITIONS.context}`);
}

async function fixturesCheck(states: readonly SetState[]): Promise<void> {
  await onFixtures("fixtures-check", states, "do not read back as their files, or could not be removed");
  console.log(`The ${states.length} fixture sets read back as their files`);
}

// Takes a step of the upgrade of a workload cluster of its own on the real project, for a reviewer to follow in the app
// (SPEC-0012, "Manual verification"), after the checks that `capture` makes of the environment.
async function upgradeCommand(step: UpgradeStep | undefined): Promise<void> {
  ensure(step, "upgrade takes a step");
  await takeUpgradeStep(step, checkedRealProject, removeCapture);
}

// kubectl on a workload cluster from the node of the management cluster, after the checks of the target: the kubeconfig
// goes from its Secret to a file of that node, for its root alone, which ends with the command. It reaches neither this
// process nor what it prints.
const ON_WORKLOAD = [
  "set -euo pipefail",
  "umask 077",
  "file=$(mktemp)",
  `trap 'rm -f "$file"' EXIT`,
  "namespace=$1 cluster=$2",
  "shift 2",
  `kubectl --kubeconfig /etc/kubernetes/admin.conf --namespace "$namespace" get secret "$cluster-kubeconfig" --output 'jsonpath={.data.value}' | base64 -d > "$file"`,
  `kubectl --kubeconfig "$file" "$@"`,
].join("\n");

function onWorkload(namespace: string, cluster: string, args: string[]): string {
  verifyTarget(MANAGEMENT);

  const node = recordedNode(MANAGEMENT);

  ensure(node, `The state folder has no record of the node of ${MANAGEMENT.name}`);
  return run("docker", ["exec", node, "bash", "-c", ON_WORKLOAD, "bash", namespace, cluster, ...args], { quiet: true });
}

// Brings Clusters of the fleet of the demo to the start (SPEC-0027, "The demo, the pictures and the video"), after the
// checks that `capture` makes of the environment.
async function fleetCommand(clusters: readonly FleetCluster[]): Promise<void> {
  await bringFleet({ ...(await checkedRealProject()), onWorkload }, clusters);
  console.log(kubectl(MANAGEMENT, ["get", "clusters.v1beta2.cluster.x-k8s.io", "--all-namespaces"]).trimEnd());
}

export const COMMAND_NAMES = [
  "up",
  "up-definitions",
  "up-kamaji",
  "up-bare",
  "down",
  "demo",
  "check-pins",
  "capture",
  "capture-kamaji",
  "fixtures-up",
  "fixtures-down",
  "fixtures-check",
  "upgrade",
  "fleet",
] as const;

type CommandName = (typeof COMMAND_NAMES)[number];

// A command line: its command, the states of the fixtures that it takes, the states of the captures of Kamaji among
// them since their sets are in the repository, and the states of the captures of Kamaji that `capture-kamaji` takes
// (SPEC-0028, P7).
export interface ParsedCommand {
  name: CommandName;
  states: SetState[];
  kamajiStates: KamajiState[];
  // The step of the upgrade that `upgrade` takes (SPEC-0012, "Manual verification"); undefined for every other command.
  upgradeStep?: UpgradeStep;
  // The Clusters that `fleet` brings to the start (SPEC-0027); undefined for every other command.
  fleet?: FleetCluster[];
}

// Each command, whether `main` checks Docker for it first, and the states it takes: none, at least one, or, when none
// is given, every one. `capture` takes only the states of the fixtures that it captures, and `capture-kamaji` the
// states of the captures of Kamaji alone. `down` uses Docker, and checks it itself, under the lock of the run, so that
// it gives the settings of the host back also when Docker is not the local one or does not answer: its flag is false
// (SPEC-0028, P2).
const COMMANDS: Record<
  CommandName,
  {
    run: (parsed: ParsedCommand) => void | Promise<void>;
    docker: boolean;
    states: "none" | "required" | "optional" | "kamaji" | "upgrade" | "fleet";
  }
> = {
  up: { run: up, docker: true, states: "none" },
  "up-definitions": { run: upDefinitions, docker: true, states: "none" },
  "up-kamaji": { run: upKamaji, docker: true, states: "none" },
  "up-bare": { run: upBare, docker: true, states: "none" },
  down: { run: down, docker: false, states: "none" },
  demo: { run: demo, docker: true, states: "none" },
  "check-pins": { run: checkPins, docker: false, states: "none" },
  capture: { run: (parsed) => capture(parsed.states), docker: true, states: "required" },
  "capture-kamaji": { run: (parsed) => captureKamaji(parsed.kamajiStates), docker: true, states: "kamaji" },
  "fixtures-up": { run: (parsed) => fixturesUp(parsed.states), docker: true, states: "required" },
  "fixtures-down": { run: (parsed) => fixturesDown(parsed.states), docker: true, states: "optional" },
  "fixtures-check": { run: (parsed) => fixturesCheck(parsed.states), docker: true, states: "optional" },
  upgrade: { run: (parsed) => upgradeCommand(parsed.upgradeStep), docker: true, states: "upgrade" },
  fleet: { run: (parsed) => fleetCommand(parsed.fleet ?? []), docker: true, states: "fleet" },
};

// The command of the arguments, which must be one of the commands, and the states that follow it, which must be
// states of the fixtures, or `all`, for a command that takes them, or states of the captures of Kamaji, or `all`, for
// `capture-kamaji`. A state of the captures of Kamaji named to `capture` is refused with the command that captures it.
export function parseCommand(argv: readonly string[]): ParsedCommand {
  const [name, ...rest] = argv;
  const usage = `Usage: node e2e/scripts/environment.mts <${COMMAND_NAMES.join("|")}> [<state>...|all]`;

  ensure(
    COMMAND_NAMES.some((command) => command === name),
    usage,
  );

  const command = COMMANDS[name as CommandName];

  ensure(command.states !== "none" || !rest.length, usage);
  ensure(
    (command.states !== "required" && command.states !== "kamaji") || rest.length,
    `${usage}: ${name} takes the states of the fixtures`,
  );
  if (command.states === "upgrade") {
    return { name: name as CommandName, states: [], kamajiStates: [], upgradeStep: upgradeStepOf(rest) };
  }
  if (command.states === "fleet") {
    return { name: name as CommandName, states: [], kamajiStates: [], fleet: fleetOf(rest) };
  }
  if (command.states === "kamaji") {
    return { name: name as CommandName, states: [], kamajiStates: kamajiStatesOf(rest) };
  }
  for (const state of name === "capture" ? rest : []) {
    ensure(
      !KAMAJI_STATES.some((item) => item.name === state),
      `${state} is a state of the captures of Kamaji, which pnpm e2e:fixtures:capture:kamaji alone captures`,
    );
  }
  return {
    name: name as CommandName,
    states: command.states === "none" ? [] : statesOf(rest.length ? rest : ["all"], name === "capture"),
    kamajiStates: [],
  };
}

// Runs a command: Docker first, for a command whose flag asks `main` to check it, then the state folder, under the lock
// of the run, under which `down` checks Docker itself. The kubeconfig files of the user are compared before and after
// the command, whether it succeeded or failed; a change is reported after the error of the command, if it had one.
export async function main(argv: readonly string[]): Promise<void> {
  const parsed = parseCommand(argv);
  const command = COMMANDS[parsed.name];

  process.umask(0o077);
  if (command.docker) localDocker();
  preparePrivateFolder(STATE, ROOT);

  const files = kubeconfigFiles(process.env, homedir(), STATE);
  const before = fingerprints(files);
  const release = takeLock(STATE, process.pid, alive);
  let failure: unknown;

  try {
    await command.run(parsed);
  } catch (error) {
    failure = error;
  } finally {
    release();
  }

  const changed = changedFiles(before, fingerprints(files));

  if (changed.length) {
    const change = new Error(
      `The kubeconfig ${changed.join(", ")} changed during the run. The scripts never write it: check which program did`,
    );

    if (failure === undefined) failure = change;
    else console.error(`Error: ${change.message}`);
  }
  if (failure !== undefined) throw failure;
}

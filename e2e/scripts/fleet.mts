/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The fleet of the demo (SPEC-0027, "The demo, the pictures and the video"): five workload clusters beside those of
// `pnpm demo:up`, in namespaces of their own, named as a team would name them, each in a state of its own. Four of them
// are simulated by the development provider in its own memory, with no container, and one runs on Docker, since only a
// real cluster has a Node to open. The functions take the project that `commands.mts` gives them, whose every request
// checks the target first, so that a test gives its own.

import { setTimeout as delay } from "node:timers/promises";
import { ensure } from "./checks.mts";
import { CLUSTER_NETWORK, KINDNET_LABEL, KUBELET_ARGUMENTS } from "./manifests.mts";
import { condition, is, list, MINUTES_TO_HEALTHY, notHealthy, notPaused, ofKind, until } from "./states.mts";

import type { KubeObject } from "./fixtures.mts";
import type { RealProject } from "./states.mts";

/** The namespace of the classes of the fleet, which every team of it uses. */
export const FLEET_CLASSES_NAMESPACE = "platform";

/**
 * The field manager that writes the Clusters of the fleet. Freelens names who wrote a number last where it asks to change
 * it, so a picture shows this name: that of a pipeline of a team, and not the one of the scripts.
 */
export const FLEET_WRITER = "platform-pipeline";

/** What the fleet asks of the real project beside what the other commands ask. */
export interface FleetProject extends RealProject {
  /**
   * kubectl on a workload cluster, run on the node of the management cluster, from where the API server that the
   * development provider holds in memory answers. The kubeconfig never leaves that node.
   */
  onWorkload(namespace: string, cluster: string, args: string[]): string;
}

export type FleetState = "healthy" | "rolling out" | "degraded" | "paused" | "being created";

export interface FleetCluster {
  readonly name: string;
  readonly namespace: string;
  readonly state: FleetState;
  readonly class: FleetClass["name"];
  /** Which of the two versions of the pins it asks for: the older one leaves an upgrade to ask. */
  readonly version: "to upgrade" | "newest";
  readonly controlPlane: number;
  readonly workers: number;
  readonly region: string;
}

interface FleetClass {
  readonly name: "standard" | "compute-optimized" | "dedicated" | "preview";
  /** How long the first start of a machine takes, for the control plane and for the workers; "docker" for containers. */
  readonly controlPlane: string;
  readonly workers: string;
}

// The seconds that a machine of the rollout takes to start: one at a time, so that a rollout of as many Machines as those
// of `web-prod` lasts more than the ten minutes of the tour.
const SLOW_START = 180;

/** The classes. A machine of `preview` never starts, so that a Cluster of it stays the one that is being created. */
export const FLEET_CLASSES: readonly FleetClass[] = [
  { name: "standard", controlPlane: "10s", workers: "10s" },
  { name: "compute-optimized", controlPlane: "10s", workers: `${SLOW_START}s` },
  { name: "dedicated", controlPlane: "docker", workers: "docker" },
  { name: "preview", controlPlane: "8760h", workers: "10s" },
];

/** The five, in the order in which they are made: the rollout comes last, since it is the state that ends by itself. */
export const FLEET: readonly FleetCluster[] = [
  {
    ...{ name: "payments-prod", namespace: "payments", state: "healthy", class: "dedicated" },
    ...{ version: "to upgrade", controlPlane: 1, workers: 2, region: "eu-west-1" },
  },
  {
    ...{ name: "data-prod", namespace: "data", state: "degraded", class: "standard" },
    ...{ version: "newest", controlPlane: 3, workers: 3, region: "eu-central-1" },
  },
  {
    ...{ name: "data-dev", namespace: "data", state: "being created", class: "preview" },
    ...{ version: "newest", controlPlane: 1, workers: 2, region: "eu-central-1" },
  },
  {
    ...{ name: "web-staging", namespace: "web", state: "paused", class: "standard" },
    ...{ version: "to upgrade", controlPlane: 1, workers: 2, region: "us-east-1" },
  },
  {
    ...{ name: "web-prod", namespace: "web", state: "rolling out", class: "standard" },
    ...{ version: "newest", controlPlane: 3, workers: 8, region: "us-east-1" },
  },
];

/** The clusters of the fleet that are containers, which `down` deletes as those of the other commands. */
export const FLEET_ON_DOCKER: readonly { readonly name: string }[] = FLEET.filter((cluster) => onDocker(cluster)).map(
  ({ name }) => ({ name }),
);

/** The clusters of the arguments after the command, every one when there is none. */
export function fleetOf(argv: readonly string[]): FleetCluster[] {
  const unknown = argv.filter((name) => !FLEET.some((cluster) => cluster.name === name));

  ensure(
    unknown.length === 0,
    `Usage: pnpm demo:fleet [<cluster>...]: ${unknown.join(", ")} is none of ${FLEET.map(({ name }) => name).join(", ")}`,
  );
  return FLEET.filter((cluster) => argv.length === 0 || argv.includes(cluster.name));
}

function onDocker(cluster: FleetCluster): boolean {
  return FLEET_CLASSES.some((each) => each.name === cluster.class && each.workers === "docker");
}

const CLUSTERS = "clusters.v1beta2.cluster.x-k8s.io";
const CLUSTER_NAME = "cluster.x-k8s.io/cluster-name";
const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io/v1beta2";
const CONTROL_PLANE = "controlplane.cluster.x-k8s.io/v1beta2";
const BOOTSTRAP = "bootstrap.cluster.x-k8s.io/v1beta2";
const CORE = "cluster.x-k8s.io/v1beta2";

// An object of the namespace of the classes.
function shared(apiVersion: string, kind: string, name: string, spec: Record<string, unknown>) {
  return { apiVersion, kind, metadata: { name, namespace: FLEET_CLASSES_NAMESPACE }, spec };
}

// The name of the template of the machines that start in a time, or of those that are containers.
function machinesNamed(start: string): string {
  return start === "docker" ? "containers" : `starts-in-${start}`;
}

// The template of the machines that start in a time, simulated in memory, or of those that are containers.
function machineTemplate(start: string) {
  const provisioning = (startupDuration: string) => ({ provisioning: { startupDuration, startupJitter: "0.2" } });

  return shared(INFRASTRUCTURE, "DevMachineTemplate", machinesNamed(start), {
    template: {
      spec: {
        backend:
          start === "docker"
            ? { docker: {} }
            : {
                inMemory: {
                  vm: provisioning(start),
                  node: provisioning("2s"),
                  apiServer: provisioning("2s"),
                  etcd: provisioning("2s"),
                },
              },
      },
    },
  });
}

// The variables of every class, which a Cluster sets and which the form that creates one asks for. No patch reads them:
// they are there to be seen.
const VARIABLES = [
  {
    name: "region",
    required: true,
    schema: {
      openAPIV3Schema: {
        type: "string",
        enum: ["eu-central-1", "eu-west-1", "us-east-1"],
        default: "eu-west-1",
        description: "The region of the machines.",
      },
    },
  },
  {
    name: "workerSize",
    required: false,
    schema: {
      openAPIV3Schema: {
        type: "string",
        enum: ["small", "medium", "large"],
        default: "medium",
        description: "The size of each worker machine.",
      },
    },
  },
  {
    name: "backupEnabled",
    required: false,
    schema: {
      openAPIV3Schema: { type: "boolean", default: true, description: "Whether etcd is backed up every night." },
    },
  },
];

/** The classes with their templates, for the two versions of the project. */
export function fleetClasses(versions: readonly string[]): KubeObject[] {
  const nodeRegistration = { kubeletExtraArgs: KUBELET_ARGUMENTS };
  const starts = [...new Set(FLEET_CLASSES.flatMap((each) => [each.controlPlane, each.workers]))];
  const template = (apiVersion: string, kind: string, name: string) => ({ templateRef: { apiVersion, kind, name } });

  return [
    ...starts.map(machineTemplate),
    shared(INFRASTRUCTURE, "DevClusterTemplate", "in-memory", { template: { spec: { backend: { inMemory: {} } } } }),
    shared(INFRASTRUCTURE, "DevClusterTemplate", "containers", { template: { spec: { backend: { docker: {} } } } }),
    shared(CONTROL_PLANE, "KubeadmControlPlaneTemplate", "standard", {
      template: {
        spec: {
          kubeadmConfigSpec: {
            clusterConfiguration: { apiServer: { certSANs: ["localhost", "127.0.0.1", "0.0.0.0"] } },
            initConfiguration: { nodeRegistration },
            joinConfiguration: { nodeRegistration },
          },
        },
      },
    }),
    shared(BOOTSTRAP, "KubeadmConfigTemplate", "standard", {
      template: { spec: { joinConfiguration: { nodeRegistration } } },
    }),
    ...FLEET_CLASSES.map((each) =>
      shared(CORE, "ClusterClass", each.name, {
        kubernetesVersions: versions,
        variables: VARIABLES,
        infrastructure: template(
          INFRASTRUCTURE,
          "DevClusterTemplate",
          each.workers === "docker" ? "containers" : "in-memory",
        ),
        controlPlane: {
          ...template(CONTROL_PLANE, "KubeadmControlPlaneTemplate", "standard"),
          machineInfrastructure: template(INFRASTRUCTURE, "DevMachineTemplate", machinesNamed(each.controlPlane)),
        },
        workers: {
          machineDeployments: [
            {
              class: "general",
              bootstrap: template(BOOTSTRAP, "KubeadmConfigTemplate", "standard"),
              infrastructure: template(INFRASTRUCTURE, "DevMachineTemplate", machinesNamed(each.workers)),
              // A Node that is not ready is unhealthy after a minute, and no Machine is replaced for it: the one that says
              // why its Cluster is Degraded stays there to be read.
              healthCheck: {
                checks: {
                  nodeStartupTimeoutSeconds: 0,
                  unhealthyNodeConditions: [
                    { type: "Ready", status: "False", timeoutSeconds: 60 },
                    { type: "Ready", status: "Unknown", timeoutSeconds: 300 },
                  ],
                },
                remediation: { triggerIf: { unhealthyLessThanOrEqualTo: 0 } },
              },
            },
          ],
        },
      }),
    ),
  ];
}

/** The Cluster as its team writes it, before its state. */
export function fleetCluster(cluster: FleetCluster, project: Pick<RealProject, VersionsOfProject>): KubeObject {
  return {
    apiVersion: CORE,
    kind: "Cluster",
    metadata: {
      name: cluster.name,
      namespace: cluster.namespace,
      labels: { team: cluster.namespace, ...(onDocker(cluster) ? { [KINDNET_LABEL.key]: KINDNET_LABEL.value } : {}) },
    },
    spec: {
      clusterNetwork: CLUSTER_NETWORK,
      topology: {
        classRef: { name: cluster.class, namespace: FLEET_CLASSES_NAMESPACE },
        version: cluster.version === "newest" ? project.kubernetesVersion : project.upgradeFromKubernetesVersion,
        controlPlane: { replicas: cluster.controlPlane },
        workers: {
          machineDeployments: [
            {
              class: "general",
              name: "general",
              replicas: cluster.workers,
              rollout: { strategy: { type: "RollingUpdate", rollingUpdate: { maxSurge: 1, maxUnavailable: 0 } } },
            },
          ],
        },
        variables: [{ name: "region", value: cluster.region }],
      },
    },
  };
}

type VersionsOfProject = "kubernetesVersion" | "upgradeFromKubernetesVersion";

/** The objects of one Cluster among those of its namespace: the Cluster itself, and what carries its label. */
export function partsOf(objects: readonly KubeObject[], cluster: string): KubeObject[] {
  return objects.filter((object) =>
    object.kind === "Cluster"
      ? object.metadata.name === cluster
      : object.metadata.labels?.[CLUSTER_NAME] === cluster && object.kind !== "ClusterResourceSetBinding",
  );
}

// What keeps a Cluster from the state that the fleet gives it, or undefined once it has it, each over the objects of that
// Cluster alone.
const MISSING: Readonly<Record<FleetState, (parts: readonly KubeObject[]) => string | undefined>> = {
  healthy: notHealthy,
  paused: notPaused,
  "rolling out": (parts) => {
    const [deployment] = ofKind(parts, "MachineDeployment");
    const { replicas, upToDateReplicas } = (deployment?.status ?? {}) as Record<string, number | undefined>;

    if (!is(deployment, "RollingOut", "True")) return "its MachineDeployment does not report RollingOut True";
    if (!upToDateReplicas || !replicas || upToDateReplicas >= replicas) {
      return `${upToDateReplicas ?? 0} of ${replicas ?? 0} Machines are of the new template`;
    }
    return undefined;
  },
  degraded: (parts) =>
    ofKind(parts, "Machine").some((machine) => is(machine, "HealthCheckSucceeded", "False"))
      ? undefined
      : "no Machine fails its health check",
  "being created": (parts) => {
    const [cluster] = ofKind(parts, "Cluster");
    const available = condition(cluster, "Available");

    if (!ofKind(parts, "Machine").length) return "it has no Machine";
    return available?.status === "False" ? undefined : `it reports Available ${available?.status ?? "nothing"}`;
  },
};

function waitFor(project: RealProject, cluster: FleetCluster, state: FleetState): Promise<KubeObject[]> {
  return until(project, cluster.namespace, {
    what: `${cluster.name} to be ${state}`,
    check: (objects) => MISSING[state](partsOf(objects, cluster.name)),
    minutes: MINUTES_TO_HEALTHY,
  });
}

function patchFleetCluster(project: RealProject, cluster: FleetCluster, spec: Record<string, unknown>): void {
  project.kubectl([
    ...["patch", CLUSTERS, cluster.name, "--namespace", cluster.namespace],
    ...["--type", "merge", "--patch", JSON.stringify({ spec })],
  ]);
}

// The condition that a kubelet writes when its container runtime does not answer, on one Node of the workers.
function breakNode(project: FleetProject, cluster: FleetCluster, objects: readonly KubeObject[]): void {
  const worker = ofKind(partsOf(objects, cluster.name), "Machine")
    .filter((machine) => machine.metadata.labels?.["cluster.x-k8s.io/control-plane"] === undefined)
    .sort((one, other) => one.metadata.name.localeCompare(other.metadata.name))[0];
  const node = (worker?.status?.nodeRef as { name?: string } | undefined)?.name;

  ensure(node, `${cluster.name}: no worker has a Node`);
  project.onWorkload(cluster.namespace, cluster.name, [
    ...["patch", "node", node, "--type", "strategic", "--patch"],
    JSON.stringify({
      status: {
        conditions: [
          {
            type: "Ready",
            status: "False",
            reason: "KubeletNotReady",
            message: "container runtime is down",
            lastTransitionTime: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
          },
        ],
      },
    }),
  ]);
}

// Gives a Cluster that is there its state, and waits until it has it.
async function settle(project: FleetProject, cluster: FleetCluster): Promise<void> {
  if (cluster.state !== "being created") {
    const objects = await waitFor(project, cluster, "healthy");

    if (cluster.state === "degraded") breakNode(project, cluster, objects);
    if (cluster.state === "paused") patchFleetCluster(project, cluster, { paused: true });
    if (cluster.state === "rolling out") {
      patchFleetCluster(project, cluster, {
        topology: { classRef: { name: "compute-optimized", namespace: FLEET_CLASSES_NAMESPACE } },
      });
    }
  }
  if (cluster.state !== "healthy") await waitFor(project, cluster, cluster.state);
  project.log(`${cluster.name}: ${cluster.state}`);
}

// Deletes the Clusters of a namespace of the fleet that `which` names, resumed first, since a controller leaves what is
// paused alone, and waits until they are gone.
async function remove(project: RealProject, namespace: string, which: (name: string) => boolean): Promise<void> {
  const there = () =>
    (
      JSON.parse(project.kubectl(["get", CLUSTERS, "--namespace", namespace, "--output", "json"])) as {
        items: KubeObject[];
      }
    ).items.filter((object) => which(object.metadata.name));
  const found = there();

  for (const { metadata, spec } of found) {
    if (spec?.paused) {
      project.kubectl([
        ...["patch", CLUSTERS, metadata.name, "--namespace", namespace],
        ...["--type", "merge", "--patch", JSON.stringify({ spec: { paused: null } })],
      ]);
    }
    project.kubectl(["delete", CLUSTERS, metadata.name, "--namespace", namespace, "--wait=false"]);
  }

  const deadline = Date.now() + MINUTES_TO_HEALTHY * 60_000;

  while (there().length) {
    ensure(Date.now() < deadline, `${namespace}: its Clusters did not go within ${MINUTES_TO_HEALTHY} minutes`);
    await (project.pause ?? delay)(3_000);
  }
}

/**
 * Brings Clusters of the fleet to the start: what is there of them is deleted, and they are made again, each in its state.
 * All of them at once, but the one that rolls out, whose state starts once the others are ready; every other Cluster of
 * their namespaces, as one that the form made, goes too when the whole fleet is asked.
 */
export async function bringFleet(project: FleetProject, clusters: readonly FleetCluster[]): Promise<void> {
  const whole = clusters.length === FLEET.length;
  const namespaces = [...new Set([FLEET_CLASSES_NAMESPACE, ...clusters.map((cluster) => cluster.namespace)])];

  project.apply(
    list([
      ...namespaces.map((name) => ({ apiVersion: "v1", kind: "Namespace", metadata: { name } })),
      ...fleetClasses([project.upgradeFromKubernetesVersion, project.kubernetesVersion]),
    ]),
  );
  await Promise.all(
    namespaces.map((namespace) =>
      remove(project, namespace, (name) => whole || clusters.some((cluster) => cluster.name === name)),
    ),
  );
  for (const cluster of clusters) {
    if (onDocker(cluster)) project.apply(project.kindnet(cluster.namespace));
    project.apply(list([fleetCluster(cluster, project)]), FLEET_WRITER);
  }

  const last = clusters.filter((cluster) => cluster.state === "rolling out");

  await Promise.all(clusters.filter((cluster) => !last.includes(cluster)).map((cluster) => settle(project, cluster)));
  for (const cluster of last) await settle(project, cluster);
}

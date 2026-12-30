/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// `pnpm demo:fleet` (SPEC-0027, "The demo, the pictures and the video"), with a real project made for the test, which
// answers as the controllers do: what the five Clusters are, that every reference of their classes names an object that
// goes with them, the order of what is sent, and that the kubeconfig of a workload cluster is asked by nothing here.

import { describe, expect, it } from "vitest";
import { DOWN_WORKLOADS, parseCommand } from "../e2e/scripts/commands.mts";
import { FIXTURE_RESOURCES } from "../e2e/scripts/fixtures.mts";
import {
  bringFleet,
  FLEET,
  FLEET_CLASSES,
  FLEET_CLASSES_NAMESPACE,
  FLEET_ON_DOCKER,
  fleetClasses,
  fleetCluster,
  fleetOf,
  partsOf,
} from "../e2e/scripts/fleet.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { FleetProject } from "../e2e/scripts/fleet.mts";

// Versions that no pin holds, so that one written by hand fails.
const FROM = "v0.0.1";
const TO = "v0.0.2";

const VERSIONS = { kubernetesVersion: TO, upgradeFromKubernetesVersion: FROM };

interface Topology {
  classRef: { name: string; namespace: string };
  version: string;
  controlPlane: { replicas: number };
  workers: { machineDeployments: { replicas: number }[] };
  variables: { name: string; value: unknown }[];
}

const topologyOf = (cluster: KubeObject) => cluster.spec?.topology as Topology;
const conditions = (values: Record<string, string>) => ({
  conditions: Object.entries(values).map(([type, status]) => ({ type, status })),
});

// The objects of a Cluster as its controllers would hold them: every part healthy, but for what its spec, its class and
// the Nodes broken say. `reads` counts the readings since its class changed, after the first of which a Machine is new.
function partsAsReconciled(cluster: KubeObject, broken: ReadonlySet<string>, reads: number): KubeObject[] {
  const { name, namespace } = cluster.metadata;
  const topology = topologyOf(cluster);
  const paused = cluster.spec?.paused ? "True" : "False";
  const created = topology.classRef.name === "preview";
  const rolling = topology.classRef.name === "compute-optimized";
  const labels = { "cluster.x-k8s.io/cluster-name": name };
  const workers = topology.workers.machineDeployments[0]?.replicas ?? 0;
  const machine = (id: string, extra: Record<string, string>) => ({
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: { name: `${name}-${id}`, namespace, labels: { ...labels, ...extra } },
    status: {
      ...(created ? {} : { nodeRef: { name: `${name}-${id}-node` } }),
      ...conditions({ HealthCheckSucceeded: broken.has(`${name}-${id}-node`) ? "False" : "True", Paused: paused }),
    },
  });

  return [
    { ...cluster, status: conditions({ Available: created ? "False" : "True", Paused: paused }) },
    machine("control-plane-0", { "cluster.x-k8s.io/control-plane": "" }),
    ...(created ? [] : Array.from({ length: workers }, (_, index) => machine(`general-${index}`, {}))),
    {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "MachineDeployment",
      metadata: { name: `${name}-general`, namespace, labels },
      status: {
        replicas: workers,
        upToDateReplicas: rolling ? Math.min(reads, 1) : workers,
        ...conditions({ RollingOut: rolling ? "True" : "False", Paused: paused }),
      },
    },
  ];
}

// A real project that holds the Clusters given, applies those of a manifest, and records every request in its order.
function projectWith(there: readonly KubeObject[] = []) {
  const requests: string[] = [];
  const clusters = new Map(there.map((cluster) => [`${cluster.metadata.namespace}/${cluster.metadata.name}`, cluster]));
  const broken = new Set<string>();
  const reads = new Map<string, number>();
  const inNamespace = (namespace: string) =>
    [...clusters.values()].filter((each) => each.metadata.namespace === namespace);
  const project: FleetProject = {
    ...VERSIONS,
    kubectl: (args) => {
      const namespace = args[args.indexOf("--namespace") + 1] ?? "";
      const key = `${namespace}/${args[2]}`;

      if (args[0] === "get" && args[1] === FIXTURE_RESOURCES.join(",")) {
        return JSON.stringify({
          items: inNamespace(namespace).flatMap((cluster) => {
            const count = reads.get(cluster.metadata.name) ?? 0;

            if (topologyOf(cluster).classRef.name === "compute-optimized") reads.set(cluster.metadata.name, count + 1);
            return partsAsReconciled(cluster, broken, count);
          }),
        });
      }
      if (args[0] === "get") return JSON.stringify({ items: inNamespace(namespace) });

      const cluster = clusters.get(key);

      if (cluster === undefined) throw new Error(`${key} is not there`);
      if (args[0] === "delete") {
        requests.push(`delete ${key}`);
        // A controller leaves a paused Cluster as it is, its deletion too.
        if (cluster.spec?.paused) throw new Error(`${key} is paused, and its deletion never ends`);
        clusters.delete(key);
        return "";
      }

      const { spec } = JSON.parse(args[args.indexOf("--patch") + 1] ?? "") as { spec: Record<string, unknown> };

      requests.push(`patch ${key} ${JSON.stringify(spec)}`);
      clusters.set(key, {
        ...cluster,
        spec: { ...cluster.spec, ...spec, topology: { ...topologyOf(cluster), ...(spec.topology as object) } },
      });
      return "";
    },
    apply: (manifest, manager) => {
      const { items } = JSON.parse(manifest) as { items: KubeObject[] };
      const names = items.map((item) => `${item.kind} ${item.metadata.name}`).join(", ");

      requests.push(`apply ${names}${manager === undefined ? "" : ` by ${manager}`}`);
      for (const item of items.filter(({ kind }) => kind === "Cluster")) {
        clusters.set(`${item.metadata.namespace}/${item.metadata.name}`, item);
      }
    },
    onWorkload: (namespace, cluster, args) => {
      requests.push(`on ${namespace}/${cluster}: ${args.slice(0, 3).join(" ")}`);
      broken.add(args[2] ?? "");
      expect(JSON.parse(args.at(-1) ?? "")).toMatchObject({
        status: { conditions: [{ type: "Ready", status: "False", message: "container runtime is down" }] },
      });
      return "";
    },
    clusterctl: () => "",
    generate: () => "",
    kindnet: (namespace) =>
      JSON.stringify({ items: [{ kind: "ConfigMap", metadata: { name: "cni-kindnet", namespace } }] }),
    resources: FIXTURE_RESOURCES,
    log: (line) => requests.push(line),
    pause: () => new Promise((resolve) => setImmediate(resolve)),
    clusterApiVersion: "v0.0.0",
  };

  return { project, requests, clusters, reads };
}

describe("the fleet of the demo (SPEC-0027)", () => {
  it("has a Cluster in each of the five states, in the namespaces of its teams, none with a name of a test", () => {
    expect(new Set(FLEET.map((cluster) => cluster.state)).size).toBe(5);
    expect(FLEET).toHaveLength(5);
    for (const { name, namespace } of FLEET) {
      expect(name).toMatch(new RegExp(`^${namespace}-[a-z]+$`));
      expect(SET_STATES.map((state) => state.namespace)).not.toContain(namespace);
    }
  });

  it("has one Cluster on Docker, the healthy one, whose containers down deletes, with the label of its network", () => {
    expect(FLEET_ON_DOCKER).toEqual([{ name: FLEET.find((cluster) => cluster.state === "healthy")?.name }]);
    expect(DOWN_WORKLOADS).toEqual(expect.arrayContaining([...FLEET_ON_DOCKER]));
    expect(
      FLEET.filter((cluster) => fleetCluster(cluster, VERSIONS).metadata.labels?.cni !== undefined).map(({ name }) => ({
        name,
      })),
    ).toEqual(FLEET_ON_DOCKER);
  });

  it("leaves an upgrade to ask to the healthy one, and takes both versions from the project", () => {
    const versions = FLEET.map((cluster) => topologyOf(fleetCluster(cluster, VERSIONS)).version);

    expect(new Set(versions)).toEqual(new Set([FROM, TO]));
    expect(versions[FLEET.findIndex((cluster) => cluster.state === "healthy")]).toBe(FROM);
  });

  it("gives every class templates that go with it, the versions, and variables that a Cluster of the fleet can set", () => {
    const objects = fleetClasses([FROM, TO]);
    const keys = objects.map((object) => `${object.apiVersion} ${object.kind} ${object.metadata.name}`);
    const classes = objects.filter((object) => object.kind === "ClusterClass");

    expect(new Set(keys).size).toBe(keys.length);
    expect(objects.every((object) => object.metadata.namespace === FLEET_CLASSES_NAMESPACE)).toBe(true);
    expect(classes.map((object) => object.metadata.name)).toEqual(FLEET_CLASSES.map(({ name }) => name));

    const named = [...JSON.stringify(classes).matchAll(/"templateRef":(\{[^}]+\})/g)].map((match) => {
      const { apiVersion, kind, name } = JSON.parse(match[1] ?? "") as Record<string, string>;

      return `${apiVersion} ${kind} ${name}`;
    });

    // Five references of each class, and no template that no class names.
    expect(named).toHaveLength(5 * classes.length);
    expect(new Set(named)).toEqual(new Set(keys.filter((key) => !key.includes("ClusterClass"))));

    for (const { spec } of classes) {
      expect(spec?.kubernetesVersions).toEqual([FROM, TO]);

      const [region] = spec?.variables as { name: string; schema: { openAPIV3Schema: { enum: string[] } } }[];

      expect(region?.name).toBe("region");
      for (const cluster of FLEET) expect(region?.schema.openAPIV3Schema.enum).toContain(cluster.region);
    }
  });

  it("reads the parts of one Cluster among those of a namespace that has two", () => {
    const objects = [
      { kind: "Cluster", metadata: { name: "web-prod" } },
      { kind: "Cluster", metadata: { name: "web-staging" } },
      { kind: "Machine", metadata: { name: "a", labels: { "cluster.x-k8s.io/cluster-name": "web-prod" } } },
      { kind: "Machine", metadata: { name: "b", labels: { "cluster.x-k8s.io/cluster-name": "web-staging" } } },
      { kind: "ClusterResourceSet", metadata: { name: "cni-kindnet" } },
    ].map((object) => ({ apiVersion: "cluster.x-k8s.io/v1beta2", ...object }));

    expect(partsOf(objects, "web-prod").map((object) => object.metadata.name)).toEqual(["web-prod", "a"]);
  });
});

describe("pnpm demo:fleet", () => {
  it("takes the Clusters by their names, every one when it is given none, and refuses any other", () => {
    expect(fleetOf([])).toEqual(FLEET);
    expect(fleetOf(["web-prod", "data-dev"]).map(({ name }) => name)).toEqual(["data-dev", "web-prod"]);
    expect(parseCommand(["fleet", "data-prod"])).toMatchObject({
      name: "fleet",
      states: [],
      fleet: [{ name: "data-prod" }],
    });
    expect(parseCommand(["up"]).fleet).toBeUndefined();
    expect(() => parseCommand(["fleet", "freelens-capi-md"])).toThrow(
      "Usage: pnpm demo:fleet [<cluster>...]: freelens-capi-md is none of payments-prod, data-prod, data-dev, web-staging, web-prod",
    );
  });

  it("makes the classes first, then every Cluster, brings each to its state, and rolls one out once the others are ready", async () => {
    const { project, requests, clusters, reads } = projectWith();

    await bringFleet(project, FLEET);

    expect(requests[0]).toMatch(
      /^apply Namespace platform, Namespace payments, Namespace data, Namespace web, DevMachineTemplate /,
    );
    expect(requests.slice(1, 7)).toEqual([
      "apply ConfigMap cni-kindnet",
      "apply Cluster payments-prod by platform-pipeline",
      "apply Cluster data-prod by platform-pipeline",
      "apply Cluster data-dev by platform-pipeline",
      "apply Cluster web-staging by platform-pipeline",
      "apply Cluster web-prod by platform-pipeline",
    ]);
    expect(requests.filter((request) => /^(patch|on) /.test(request))).toEqual([
      "on data/data-prod: patch node data-prod-general-0-node",
      'patch web/web-staging {"paused":true}',
      'patch web/web-prod {"topology":{"classRef":{"name":"compute-optimized","namespace":"platform"}}}',
    ]);
    for (const { name, state } of FLEET) {
      expect(requests).toContain(`${name}: ${state}`);
      if (state !== "rolling out") {
        expect(requests.indexOf(`${name}: ${state}`)).toBeLessThan(
          requests.findIndex((request) => request.startsWith("patch web/web-prod")),
        );
      }
    }
    expect(requests.at(-1)).toBe("web-prod: rolling out");
    // The first reading has no Machine of the new template yet: a rollout to show has replaced one.
    expect(reads.get("web-prod")).toBe(2);
    expect([...clusters.keys()]).toHaveLength(5);
  });

  it("brings them back to the start: it resumes a paused one before it deletes it, and deletes the one that a form made", async () => {
    const paused = FLEET.find((cluster) => cluster.state === "paused");

    if (paused === undefined) throw new Error("no Cluster of the fleet is paused");

    const before = fleetCluster(paused, VERSIONS);
    const made = { ...before, metadata: { name: "web-preview", namespace: "web" } };
    const { project, requests, clusters } = projectWith([{ ...before, spec: { ...before.spec, paused: true } }, made]);

    await bringFleet(project, FLEET);

    expect(requests.slice(1, 4)).toEqual([
      'patch web/web-staging {"paused":null}',
      "delete web/web-staging",
      "delete web/web-preview",
    ]);
    expect(clusters.has("web/web-preview")).toBe(false);
    expect(clusters.get("web/web-staging")?.spec?.paused).toBe(true);
  });

  it("touches the Clusters that it is given and no other", async () => {
    const all = projectWith();

    await bringFleet(all.project, FLEET);

    const { project, requests } = projectWith([...all.clusters.values()]);

    await bringFleet(project, fleetOf(["web-prod"]));
    expect(requests.filter((request) => request.startsWith("delete"))).toEqual(["delete web/web-prod"]);
    expect(requests.join("\n")).not.toMatch(/payments|data-|web-staging/);
  });
});

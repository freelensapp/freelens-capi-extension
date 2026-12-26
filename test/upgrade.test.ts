// The steps of `pnpm e2e:upgrade` (SPEC-0012, "Manual verification"; docs/development/TESTING.md, "Commands"), with a
// real project made for the test: which requests each step sends and in which order, that it reads the topology before it
// changes it and refuses any other than the one of the command, that it keeps what the entry of the MachineDeployments
// has of its own, that every version comes from the project, whose pins give it, and that nothing is asked of a target
// that the checks of the command refuse.

import { describe, expect, it } from "vitest";
import { DOWN_WORKLOADS, removeCapture } from "../e2e/scripts/commands.mts";
import { FIXTURE_RESOURCES } from "../e2e/scripts/fixtures.mts";
import { KINDNET_LABEL } from "../e2e/scripts/manifests.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";
import {
  askUpgrade,
  DEFER_UPGRADE,
  deferUpgrade,
  startUpgrade,
  takeUpgradeStep,
  UPGRADE_NAMESPACE,
  UPGRADE_STEPS,
  upgradeStepOf,
} from "../e2e/scripts/upgrade.mts";
import { fixtureSet } from "./fixture-sets";

import type { RealProject } from "../e2e/scripts/states.mts";

// Versions that no pin holds, so that one written by hand in a step fails.
const FROM = "v0.0.1";
const TO = "v0.0.2";

interface Entry {
  name?: string;
  class?: string;
  metadata?: { labels?: Record<string, string>; annotations?: Record<string, string> };
}

// A Cluster as the API server gives it, with the entries of the MachineDeployments of its topology.
function clusterOf(entries: Entry[], version = FROM) {
  return { spec: { topology: { version, workers: { machineDeployments: entries } } } };
}

type TestCluster = ReturnType<typeof clusterOf>;

const ENTRY: Entry = { class: "default-worker", name: "md-0" };

// A JSON patch on a copy of an object, with the operations that the command uses (RFC 6902), its pointers read as RFC
// 6901 writes them: a `test` that fails and a path that is not there refuse the whole patch, as the API server does.
function patched<T>(object: T, patch: readonly { op: string; path: string; value?: unknown }[]): T {
  const copy = structuredClone(object);

  for (const { op, path, value } of patch) {
    const keys = path
      .split("/")
      .slice(1)
      .map((key) => key.replaceAll("~1", "/").replaceAll("~0", "~"));
    const last = keys.pop() ?? "";
    const parent = keys.reduce<unknown>((at, key) => {
      const next = (at as Record<string, unknown> | undefined)?.[key];

      if (next === undefined) throw new Error(`The patch names ${path}, which is not there`);
      return next;
    }, copy) as Record<string, unknown>;

    if (op === "test") {
      if (JSON.stringify(parent[last]) !== JSON.stringify(value)) throw new Error(`The test of ${path} failed`);
    } else if (op === "add") {
      parent[last] = value;
    } else if (op === "remove") {
      if (!(last in parent)) throw new Error(`The patch removes ${path}, which is not there`);
      delete parent[last];
    } else {
      throw new Error(`The operation ${op} is not one of the command`);
    }
  }
  return copy;
}

// A real project whose workload cluster of the command is the Cluster given, or is not there: it answers each read, runs
// each JSON patch on that Cluster, and records every request and every line of the log.
function projectWith(cluster?: TestCluster, namespaces: readonly string[] = cluster ? [UPGRADE_NAMESPACE] : []) {
  const requests: string[] = [];
  const logged: string[] = [];
  const at = { cluster };
  const generated: unknown[] = [];
  const project: RealProject = {
    kubectl: (args) => {
      if (args[0] === "get" && args[1] === FIXTURE_RESOURCES.join(",")) {
        requests.push("read the namespace");
        return JSON.stringify({ items: fixtureSet("healthy") });
      }
      requests.push(args.join(" "));
      if (args[0] === "get" && args[1] === "namespace") {
        return namespaces.includes(args[2] ?? "") ? `namespace/${args[2]}\n` : "";
      }
      if (args[0] === "get") return at.cluster === undefined ? "" : JSON.stringify(at.cluster);
      if (args[0] === "patch" && args.includes("json") && at.cluster !== undefined) {
        at.cluster = patched(at.cluster, JSON.parse(args[args.indexOf("--patch") + 1] ?? "[]"));
      }
      return "";
    },
    apply: (manifest) => requests.push(`apply ${manifest}`),
    clusterctl: (args) => {
      requests.push(`clusterctl ${args.join(" ")}`);
      return "";
    },
    generate: (options) => {
      generated.push(options);
      return "the manifest of the template";
    },
    kindnet: (namespace) => `kindnet of ${namespace}`,
    resources: FIXTURE_RESOURCES,
    log: (line) => logged.push(line),
    pause: () => new Promise((resolve) => setImmediate(resolve)),
    kubernetesVersion: TO,
    upgradeFromKubernetesVersion: FROM,
    clusterApiVersion: "v0.0.0",
  };

  return { project, requests, logged, generated, entry: () => at.cluster?.spec.topology.workers.machineDeployments[0] };
}

const CLUSTER = "clusters.v1beta2.cluster.x-k8s.io";
const READ_NAMESPACE = `get namespace ${UPGRADE_NAMESPACE} --ignore-not-found --output name`;
const READ_CLUSTER = `get ${CLUSTER} ${UPGRADE_NAMESPACE} --namespace ${UPGRADE_NAMESPACE} --ignore-not-found --output json`;

describe("the arguments of pnpm e2e:upgrade (SPEC-0012, Manual verification)", () => {
  it.each(UPGRADE_STEPS.map((step) => [step]))("name the step %s", (step) => {
    expect(upgradeStepOf([step])).toBe(step);
  });

  it.each([[[]], [["stop"]], [["start", "ask"]], [["Start"]], [["constructor"]]])("are refused as %j", (argv) => {
    expect(() => upgradeStepOf(argv)).toThrow("Usage: pnpm e2e:upgrade <start|defer|ask|resume|end>");
  });
});

describe("the workload cluster of pnpm e2e:upgrade", () => {
  it("has a namespace of its own, that of no state of the fixtures, and is among those whose containers down deletes", () => {
    expect(UPGRADE_NAMESPACE).toMatch(/^freelens-capi-[a-z-]+$/);
    expect(SET_STATES.map((state) => state.namespace)).not.toContain(UPGRADE_NAMESPACE);
    expect(DOWN_WORKLOADS.map((workload) => workload.name)).toContain(UPGRADE_NAMESPACE);
  });

  it("is made by start as the capture of upgrading makes its own, at the version to upgrade from, and waited for until it is healthy", async () => {
    const { project, requests, generated } = projectWith();

    await startUpgrade(project);

    expect(requests).toEqual([
      READ_NAMESPACE,
      `create namespace ${UPGRADE_NAMESPACE}`,
      `apply kindnet of ${UPGRADE_NAMESPACE}`,
      "apply the manifest of the template",
      `label ${CLUSTER} ${UPGRADE_NAMESPACE} --namespace ${UPGRADE_NAMESPACE} ${KINDNET_LABEL.key}=${KINDNET_LABEL.value} --overwrite`,
      "read the namespace",
    ]);
    expect(generated).toEqual([
      {
        name: UPGRADE_NAMESPACE,
        namespace: UPGRADE_NAMESPACE,
        flavor: "development",
        kubernetesVersion: FROM,
        controlPlane: 1,
        workers: 1,
      },
    ]);
  });

  it("is made once: start with its namespace there refuses, and writes nothing", async () => {
    const { project, requests } = projectWith(clusterOf([ENTRY]));

    await expect(startUpgrade(project)).rejects.toThrow(
      `The namespace ${UPGRADE_NAMESPACE} is there already: go on with its workload cluster, or run pnpm e2e:upgrade end first`,
    );
    expect(requests).toEqual([READ_NAMESPACE]);
  });

  it("is asked to upgrade by ask, to the version of the workload clusters, when it asks the version to upgrade from", () => {
    const { project, requests, logged } = projectWith(clusterOf([ENTRY]));

    askUpgrade(project);

    expect(requests).toEqual([
      READ_CLUSTER,
      `patch ${CLUSTER} ${UPGRADE_NAMESPACE} --namespace ${UPGRADE_NAMESPACE} --type merge --patch ${JSON.stringify({ spec: { topology: { version: TO } } })}`,
    ]);
    expect(logged.join("\n")).toContain(`from ${FROM} to ${TO}`);
  });

  it("is asked once: ask on a topology at another version refuses, and writes nothing", () => {
    const { project, requests } = projectWith(clusterOf([ENTRY], TO));

    expect(() => askUpgrade(project)).toThrow(`asks for ${TO}, not for ${FROM}`);
    expect(requests).toEqual([READ_CLUSTER]);
  });

  it.each([
    ["defer", (project: RealProject) => deferUpgrade(project, true)],
    ["ask", askUpgrade],
    ["resume", (project: RealProject) => deferUpgrade(project, false)],
  ])("is needed by %s, which says how to make it when it is not there, and writes nothing", (_step, take) => {
    const { project, requests } = projectWith();

    expect(() => take(project)).toThrow(
      `There is no workload cluster ${UPGRADE_NAMESPACE}: run pnpm e2e:upgrade start first`,
    );
    expect(requests).toEqual([READ_CLUSTER]);
  });
});

describe("the annotation defer-upgrade of the entry of the MachineDeployments (SPEC-0012, fact 12)", () => {
  it.each<[string, Entry]>([
    ["no metadata", ENTRY],
    ["labels alone", { ...ENTRY, metadata: { labels: { team: "a" } } }],
    ["annotations of its own", { ...ENTRY, metadata: { annotations: { "example.com/owner": "a" } } }],
    [
      "labels and annotations of its own",
      { ...ENTRY, metadata: { labels: { team: "a" }, annotations: { "example.com/owner": "a" } } },
    ],
  ])("is set by defer and removed by resume on an entry with %s, which is then as it was", (_case, entry) => {
    const { project, requests, entry: now } = projectWith(clusterOf([entry]));

    deferUpgrade(project, true);
    expect(now()).toEqual({
      ...entry,
      metadata: { ...entry.metadata, annotations: { ...entry.metadata?.annotations, [DEFER_UPGRADE]: "" } },
    });
    deferUpgrade(project, false);
    expect(now()).toEqual(entry);

    // Each a read, then one patch that names the entry that was read before it changes it.
    expect(requests).toHaveLength(4);
    expect([requests[0], requests[2]]).toEqual([READ_CLUSTER, READ_CLUSTER]);
    for (const patch of [requests[1], requests[3]]) {
      expect(patch).toContain(
        `patch ${CLUSTER} ${UPGRADE_NAMESPACE} --namespace ${UPGRADE_NAMESPACE} --type json --patch [{"op":"test","path":"/spec/topology/workers/machineDeployments/0/name","value":"md-0"},`,
      );
    }
  });

  it("is set once, and removed only when it is there: another defer, or a resume with none, refuses and writes nothing", () => {
    const deferred = projectWith(clusterOf([{ ...ENTRY, metadata: { annotations: { [DEFER_UPGRADE]: "" } } }]));
    const free = projectWith(clusterOf([ENTRY]));

    expect(() => deferUpgrade(deferred.project, true)).toThrow(
      `The entry md-0 has the annotation ${DEFER_UPGRADE} already`,
    );
    expect(() => deferUpgrade(free.project, false)).toThrow(`The entry md-0 has no annotation ${DEFER_UPGRADE}`);
    expect([...deferred.requests, ...free.requests]).toEqual([READ_CLUSTER, READ_CLUSTER]);
  });

  it.each<[string, Entry[], number]>([
    ["no entry", [], 0],
    ["two entries", [ENTRY, { ...ENTRY, name: "md-1" }], 2],
    ["an entry with no name", [{ class: "default-worker" }], 1],
  ])("is never set on a topology with %s, which the command did not make", (_case, entries, count) => {
    const { project, requests } = projectWith(clusterOf(entries));

    expect(() => deferUpgrade(project, true)).toThrow(
      `The topology of ${UPGRADE_NAMESPACE} has ${count} entries of MachineDeployments, not the one that the command makes`,
    );
    expect(requests).toEqual([READ_CLUSTER]);
  });
});

describe("a step of pnpm e2e:upgrade", () => {
  const writes = (requests: readonly string[]) => requests.filter((request) => !/^(get|read) /.test(request));

  it.each(UPGRADE_STEPS.map((step) => [step]))(
    "%s waits for the checks of the environment and of the target, and does nothing on a target that they refuse",
    async (step) => {
      const { requests } = projectWith(clusterOf([ENTRY]));
      const removed: string[] = [];

      await expect(
        takeUpgradeStep(
          step,
          () => Promise.reject(new Error("the context is not that of the scripts")),
          async (_project, namespace) => {
            removed.push(namespace);
          },
        ),
      ).rejects.toThrow("the context is not that of the scripts");
      expect([...requests, ...removed]).toEqual([]);
    },
  );

  it("is the one that its name says, each on the project that the checks give", async () => {
    const none = async () => {
      throw new Error("no step but end removes the workload cluster");
    };
    const started = projectWith();
    const cluster = projectWith(clusterOf([ENTRY]));

    await takeUpgradeStep("start", async () => started.project, none);
    expect(started.requests).toContain(`create namespace ${UPGRADE_NAMESPACE}`);
    await takeUpgradeStep("defer", async () => cluster.project, none);
    expect(cluster.entry()?.metadata?.annotations).toEqual({ [DEFER_UPGRADE]: "" });
    await takeUpgradeStep("ask", async () => cluster.project, none);
    expect(writes(cluster.requests).at(-1)).toContain(`"version":"${TO}"`);
    await takeUpgradeStep("resume", async () => cluster.project, none);
    expect(cluster.entry()).toEqual(ENTRY);
  });

  it("end removes the workload cluster with its namespace as after a capture, and nothing when it is not there", async () => {
    const removed: string[] = [];
    const { project, requests, logged } = projectWith(clusterOf([ENTRY]));

    await takeUpgradeStep(
      "end",
      async () => project,
      async (_project, namespace) => {
        removed.push(namespace);
      },
    );
    expect(removed).toEqual([UPGRADE_NAMESPACE]);
    expect(requests).toEqual([]);
    expect(logged).toEqual([`${UPGRADE_NAMESPACE}: removed`]);

    const gone = projectWith();

    await takeUpgradeStep("end", async () => gone.project, removeCapture);
    expect(gone.requests).toEqual([READ_NAMESPACE]);
  });
});

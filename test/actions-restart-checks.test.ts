import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FIXTURES_FOLDER, readFixtureSet } from "../e2e/scripts/fixtures.mts";
import { clusterAndDeployment, namedWrites } from "../integration/__tests__/actions-objects";
import {
  annotationPatches,
  availableFloor,
  conditionStatusOf,
  countProblems,
  createdSinceOf,
  DATE_POLICY,
  DATE_POLICY_WORDS,
  dateOf,
  datePolicyObjects,
  dateProblems,
  datesSent,
  dateWriterOf,
  moveClock,
  otherChanges,
  RESTART_NAMES,
  RESTART_STATES,
  restartedPath,
  restartLeft,
  restartPatch,
  restartReview,
  versionedOf,
} from "../integration/__tests__/actions-restart-checks";
import { EXPECTED_ROLLOUTS_AFTER } from "../integration/__tests__/machine-deployment-expectations";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { RestartedTarget } from "../integration/__tests__/actions-restart-checks";

type Fields = Record<string, any>;

const setOf = (state: string) => readFixtureSet(path.resolve(import.meta.dirname, "..", FIXTURES_FOLDER, state));
const find = (objects: readonly KubeObject[], kind: string, name: string) => {
  const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`No ${kind} ${name}`);
  return found;
};

const POOL: RestartedTarget = { kind: "MachineDeployment", namespace: "somewhere", name: "pool" };
const PLANE: RestartedTarget = { kind: "KubeadmControlPlane", namespace: "somewhere", name: "plane" };
const DATE = "2026-12-28T15:20:31Z";
const FRAME = "https://0123abcd.renderer.freelens.app";

interface Entry {
  readonly manager: string;
  readonly time: string;
  readonly fields: Fields;
}

const DATED: Fields = { "f:spec": { "f:rollout": { "f:after": {} } } };

function pool(after: string | undefined, entries: readonly Entry[] = []): KubeObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "MachineDeployment",
    metadata: {
      name: "pool",
      namespace: "somewhere",
      managedFields: entries.map(({ fields, ...entry }) => ({ ...entry, fieldsV1: fields })),
    } as KubeObject["metadata"],
    spec: {
      replicas: 2,
      rollout: { ...(after === undefined ? {} : { after }), strategy: { rollingUpdate: { maxUnavailable: 0 } } },
    },
  };
}

describe("the objects of the steps on the definitions", () => {
  const sets = Object.fromEntries(RESTART_STATES.map((state) => [state, setOf(state)]));

  it("are the ones that each step needs: a MachineDeployment of 2 with no date nor topology, one with its rollouts paused, a control plane of one, and one of a paused Cluster", () => {
    const deployment = find(sets["rollout-states"], "MachineDeployment", RESTART_NAMES.deployment);
    const controlPlane = find(sets["without-topology"], "KubeadmControlPlane", RESTART_NAMES.controlPlane);

    expect([deployment.spec?.replicas, dateOf(deployment)]).toEqual([2, null]);
    expect((find(sets["rollout-states"], "Cluster", RESTART_NAMES.cluster).spec as Fields).topology).toBeUndefined();
    expect((deployment.spec as Fields).clusterName).toBe(RESTART_NAMES.cluster);
    expect(find(sets["rollout-states"], "MachineDeployment", RESTART_NAMES.rolloutsPaused).spec?.paused).toBe(true);
    expect([controlPlane.spec?.replicas, dateOf(controlPlane)]).toEqual([1, null]);
  });

  it("take of the state paused the Cluster and its MachineDeployment alone, which reads as paused", () => {
    const objects = clusterAndDeployment(sets.paused);

    expect(objects.map(({ kind }) => kind).sort()).toEqual(["Cluster", "MachineDeployment"]);
    expect(find(objects, "Cluster", "freelens-capi-paused").spec?.paused).toBe(true);
    expect(conditionStatusOf(find(objects, "MachineDeployment", RESTART_NAMES.paused), "Paused")).toBe("True");
  });

  it("refuse a date with a policy that its binding ties to one namespace alone, under one name", () => {
    const [policy, binding] = datePolicyObjects("somewhere") as Fields[];

    expect([policy.metadata.name, binding.metadata.name, binding.spec.policyName]).toEqual(Array(3).fill(DATE_POLICY));
    expect(policy.spec.validations).toEqual([
      {
        expression:
          "!(has(object.spec.rollout) && has(object.spec.rollout.after)) || ((has(oldObject.spec.rollout) && has(oldObject.spec.rollout.after)) && object.spec.rollout.after == oldObject.spec.rollout.after)",
        message: DATE_POLICY_WORDS,
      },
    ]);
    expect(binding.spec.matchResources.namespaceSelector.matchLabels).toEqual({
      "kubernetes.io/metadata.name": "somewhere",
    });
    expect(binding.spec.validationActions).toEqual(["Deny"]);
  });
});

describe("the requests that a step names", () => {
  it("are at the path and of the resource of each kind", () => {
    expect([restartedPath(POOL), restartedPath(PLANE)]).toEqual([
      "/apis/cluster.x-k8s.io/v1beta2/namespaces/somewhere/machinedeployments/pool",
      "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/somewhere/kubeadmcontrolplanes/plane",
    ]);
    expect([versionedOf(POOL), versionedOf(PLANE)]).toEqual([
      "machinedeployments.v1beta2.cluster.x-k8s.io",
      "kubeadmcontrolplanes.v1beta2.controlplane.cluster.x-k8s.io",
    ]);
    expect((restartReview(PLANE).body as Fields).spec.resourceAttributes).toEqual({
      verb: "patch",
      group: "controlplane.cluster.x-k8s.io",
      resource: "kubeadmcontrolplanes",
      namespace: "somewhere",
      name: "plane",
    });
  });

  it("test the uid and the date shown, then add a date where there was none, and replace one", () => {
    expect(restartPatch(POOL, "u-1", null, DATE)).toEqual({
      method: "PATCH",
      path: "/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/somewhere/machinedeployments/pool",
      query: "",
      body: [
        { op: "test", path: "/metadata/uid", value: "u-1" },
        { op: "test", path: "/spec/rollout/after", value: null },
        { op: "add", path: "/spec/rollout/after", value: DATE },
      ],
    });
    expect((restartPatch(POOL, "u-1", "2026-01-02T03:04:05Z", DATE).body as Fields[]).slice(1)).toEqual([
      { op: "test", path: "/spec/rollout/after", value: "2026-01-02T03:04:05Z" },
      { op: "replace", path: "/spec/rollout/after", value: DATE },
    ]);
  });

  it("are read whole from what the frame sent, with the query, without the reads and the metrics of the host", () => {
    const patch = restartPatch(POOL, "u-1", null, DATE);
    const requests = [
      { method: "GET", url: `${FRAME}${patch.path}` },
      { method: "POST", url: `${FRAME}/api/metrics?start=1`, body: "{}" },
      { method: "PATCH", url: `${FRAME}${patch.path}`, body: JSON.stringify(patch.body) },
      { method: "PATCH", url: `${FRAME}${patch.path}?dryRun=All`, body: JSON.stringify(patch.body) },
      { method: "DELETE", url: `${FRAME}${patch.path}` },
    ];

    expect(namedWrites(requests)).toEqual([
      patch,
      { ...patch, query: "?dryRun=All" },
      { ...patch, method: "DELETE", body: undefined },
    ]);
  });

  it("give the date that each PATCH asks for, not the one that it tests, and none of a question", () => {
    expect(datesSent([restartReview(POOL), restartPatch(POOL, "u-1", "2026-01-02T03:04:05Z", DATE)])).toEqual([DATE]);
  });
});

describe("the date that kubectl reads back", () => {
  const written = (time: string, manager = "Freelens"): Entry => ({ manager, time, fields: DATED });

  it("is right within five seconds of the time of its write, either way, in whole seconds, by the frame", () => {
    expect(dateProblems(pool(DATE, [written("2026-12-28T15:20:36Z")]))).toEqual([]);
    expect(dateProblems(pool(DATE, [written("2026-12-28T15:20:26Z")]))).toEqual([]);
  });

  it("is wrong when it is ten minutes ahead, as the clock of the frame, or behind", () => {
    expect(dateProblems(pool(DATE, [written("2026-12-28T15:10:31Z")]))).toEqual([
      `${DATE} is 600 s from the time of its write, 2026-12-28T15:10:31Z`,
    ]);
    expect(dateProblems(pool(DATE, [written("2026-12-28T15:20:37Z")]))).toEqual([
      `${DATE} is 6 s from the time of its write, 2026-12-28T15:20:37Z`,
    ]);
  });

  it("is wrong with a fraction, in another zone, by another manager, and when there is none", () => {
    const time = "2026-12-28T15:20:31Z";

    expect(dateProblems(pool("2026-12-28T15:20:31.482Z", [written(time)]))).toEqual([
      "2026-12-28T15:20:31.482Z is not of whole seconds in UTC",
    ]);
    expect(dateProblems(pool("2026-12-28T16:20:31+01:00", [written(time)]))).toEqual([
      "2026-12-28T16:20:31+01:00 is not of whole seconds in UTC",
    ]);
    expect(dateProblems(pool(DATE, [written(time, "another-tool")]))).toEqual([
      "another-tool wrote the date, not Freelens",
    ]);
    expect(dateProblems(pool(undefined))).toEqual(["the object has no date"]);
    expect(dateProblems(pool(DATE))).toEqual([`nobody is the manager of the date ${DATE}`]);
  });

  it("has as its writer the last by the time that holds the key of the date itself", () => {
    expect(
      dateWriterOf(
        pool(DATE, [
          written("2026-12-28T15:00:00Z", "newer"),
          written("2026-12-28T14:00:00Z", "older"),
          { manager: "status", time: DATE, fields: { "f:status": { "f:rollout": { "f:after": {} } } } },
          { manager: "strategy", time: DATE, fields: { "f:spec": { "f:rollout": { "f:strategy": {} } } } },
        ]),
      ),
    ).toEqual({ manager: "newer", time: "2026-12-28T15:00:00Z" });
  });

  it("is the one change of the spec: any other is named by its path, also one beside it", () => {
    const [before, after] = [pool(undefined), pool(DATE)];

    expect(otherChanges(before, after)).toEqual([]);
    // An object that had no rollout at all gains it with the date alone.
    expect(
      otherChanges({ ...before, spec: { replicas: 2 } }, { ...after, spec: { replicas: 2, rollout: { after: DATE } } }),
    ).toEqual([]);
    expect(
      otherChanges(before, {
        ...after,
        spec: {
          replicas: 3,
          rollout: { after: DATE, strategy: { rollingUpdate: { maxUnavailable: 1 } } },
          order: ["a"],
        },
      }),
    ).toEqual(["spec.replicas", "spec.rollout.strategy.rollingUpdate.maxUnavailable", "spec.order"]);
  });
});

describe("the clock that a step moves in the frame", () => {
  const real = Date;

  afterEach(() => moveClock(0));

  it("goes ahead for now alone, in each way of asking for it, and not for a date that is given", () => {
    const now = real.now();

    moveClock(600_000);
    for (const [how, moved] of [
      ["Date.now()", Date.now()],
      ["new Date()", new Date().getTime()],
      ["Date()", real.parse((Date as unknown as () => string)())],
    ] as const) {
      expect(moved - now, how).toBeGreaterThan(598_000);
      expect(moved - now, how).toBeLessThan(660_000);
    }
    expect(new Date(5).getTime()).toBe(5);
    expect(new Date(DATE).toISOString()).toBe("2026-12-28T15:20:31.000Z");
    expect(Date.parse(DATE)).toBe(real.parse(DATE));
    expect(new Date() instanceof real && new real() instanceof Date).toBe(true);
  });

  it("moves from the real clock and not from the moved one, and comes back", () => {
    moveClock(600_000);
    moveClock(600_000);
    expect(Date.now() - real.now()).toBeLessThan(660_000);
    moveClock(0);
    expect(Date).toBe(real);
  });
});

describe("the count of the row Rollout after", () => {
  it("is read after the instant, of one Machine or more, with the number asked or without", () => {
    expect(createdSinceOf("2026-12-28 16:20:31, passed: 0 of 3 Machines created since")).toBe(0);
    expect(createdSinceOf("2026-12-28 16:20:31, passed: 1 of 1 Machine created since")).toBe(1);
    expect(createdSinceOf("2026-12-28 16:20:31, passed: 12 Machines created since")).toBe(12);
  });

  it("is none while the row says none", () => {
    expect(["not set", "2026-12-28 16:20:31", "2026-12-28 16:20:31, passed"].map(createdSinceOf)).toEqual(
      Array(3).fill(undefined),
    );
  });

  it("ends at all and never goes back, whatever it starts from", () => {
    expect(countProblems([0, 1, 2], 2)).toEqual([]);
    expect(countProblems([0, 2], 2)).toEqual([]);
    expect(countProblems([1, 2], 2)).toEqual([]);
    expect(countProblems([0, 1], 2)).toEqual(["the last count is 1, not 2"]);
    expect(countProblems([0, 2, 1, 2], 2)).toEqual(["the count went back from 2 to 1"]);
    expect(countProblems([], 2)).toEqual(["the last count is none, not 2"]);
  });
});

describe("the end of a restart on the real project", () => {
  const conditions = (all: Record<string, string>) => Object.entries(all).map(([type, status]) => ({ type, status }));
  const machine = (uid: string, available = "True", deleting = false): KubeObject => ({
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: {
      name: `machine-${uid}`,
      uid,
      ...(deleting ? { deletionTimestamp: DATE } : {}),
    } as KubeObject["metadata"],
    status: { conditions: conditions({ Available: available }) },
  });
  const object = (status: Fields = {}, rollingOut: string | undefined = "False"): KubeObject => ({
    ...pool(DATE),
    status: {
      replicas: 2,
      availableReplicas: 2,
      upToDateReplicas: 2,
      conditions: rollingOut === "" ? [] : conditions({ RollingOut: rollingOut }),
      ...status,
    },
  });

  it("is there once every Machine is a new one that works and nothing rolls out", () => {
    expect(restartLeft(object(), [machine("c"), machine("d")], ["a", "b"])).toEqual([]);
  });

  it("is not there in the second in which RollingOut is still False and the Machines are those of before (T1, 5.2)", () => {
    expect(restartLeft(object(), [machine("a"), machine("b")], ["a", "b"])).toEqual([
      "the Machine machine-a is one of before",
      "the Machine machine-b is one of before",
    ]);
  });

  it("names each thing that is left", () => {
    expect(
      restartLeft(object({}, "True"), [machine("c", "False"), machine("d"), machine("e", "True", true)], []),
    ).toEqual([
      "3 Machines, of 2 asked",
      "the Machine machine-c is not available",
      "the Machine machine-e is deleting",
      "RollingOut is True",
    ]);
    expect(
      restartLeft(object({ availableReplicas: 1, upToDateReplicas: undefined }, ""), [machine("c"), machine("d")], []),
    ).toEqual([
      "RollingOut is not written",
      "status.availableReplicas is 1, of 2",
      "status.upToDateReplicas is not written, of 2",
    ]);
  });

  it("allows as many Machines missing as the strategy, and refuses to count a percentage", () => {
    const withUnavailable = (maxUnavailable: unknown): KubeObject => ({
      ...pool(DATE),
      spec: { replicas: 2, rollout: { strategy: { rollingUpdate: { maxUnavailable } } } },
    });

    expect([availableFloor(withUnavailable(0)), availableFloor(withUnavailable(1))]).toEqual([2, 1]);
    expect(availableFloor({ ...pool(DATE), spec: { replicas: 2 } })).toBe(2);
    expect(() => availableFloor(withUnavailable("25%"))).toThrow("maxUnavailable is 25%, and no number");
  });

  it("writes an annotation on the entry of the topology by its name, and takes away what it wrote alone", () => {
    const cluster = (metadata?: Fields): KubeObject => ({
      ...pool(undefined),
      kind: "Cluster",
      spec: {
        topology: {
          workers: { machineDeployments: [{ name: "other" }, { name: "md-0", ...(metadata && { metadata }) }] },
        },
      },
    });
    const place = "/spec/topology/workers/machineDeployments/1";
    const named = { op: "test", path: `${place}/name`, value: "md-0" };

    expect(annotationPatches(cluster(), "md-0", "key")).toEqual({
      add: [named, { op: "add", path: `${place}/metadata`, value: { annotations: { key: "seen" } } }],
      undo: [named, { op: "remove", path: `${place}/metadata` }],
    });

    const own = { labels: { a: "b" }, annotations: { c: "d" } };

    expect(annotationPatches(cluster(own), "md-0", "key")).toEqual({
      add: [
        named,
        { op: "add", path: `${place}/metadata`, value: { labels: { a: "b" }, annotations: { c: "d", key: "seen" } } },
      ],
      undo: [named, { op: "replace", path: `${place}/metadata`, value: own }],
    });
    expect(() => annotationPatches(cluster(), "md-1", "key")).toThrow("has no entry md-1");
  });
});

// The rows that the session of the MachineDeployments reads, against the set: the API server makes every object at the
// apply, after every date of the set, so each Machine of each MachineSet counts.
describe("the rows Rollout after of rollout-states, as their session expects them", () => {
  it("name each MachineDeployment of the set, with the Machines of all its MachineSets of the number that it asks for", () => {
    const objects = setOf("rollout-states");
    const ownedBy = (kind: string, owner: string) =>
      objects.filter(
        (object) =>
          object.kind === kind &&
          ((object.metadata.ownerReferences ?? []) as unknown as Fields[]).some(({ name }) => name === owner),
      );

    expect(
      objects
        .filter(({ kind }) => kind === "MachineDeployment")
        .map((deployment) => {
          const machines = ownedBy("MachineSet", deployment.metadata.name).flatMap((set) =>
            ownedBy("Machine", set.metadata.name),
          ).length;
          const desired = Number(deployment.spec?.replicas);

          return {
            name: deployment.metadata.name,
            ends:
              dateOf(deployment) === null
                ? "not set"
                : `, passed: ${machines} of ${desired} Machine${desired === 1 ? "" : "s"} created since`,
          };
        }),
    ).toEqual(EXPECTED_ROLLOUTS_AFTER);
  });
});

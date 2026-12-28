import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { withMetadata, withSpec } from "../../../test/status-objects";
import { ObjectSet } from "../../../test/status-views";
import { REPLICAS_MANAGED_BY, replicasSetBy } from "./machine-pool-cells";
import { ownersOf } from "./objects";
import {
  AUTOSCALER_MAX,
  AUTOSCALER_MIN,
  MACHINE_DEPLOYMENT_WORKERS,
  replicasSetByOwner,
  replicasSetByTopology,
} from "./replica-cells";
import { numberOfNow, scalePlanOf, scalingOf } from "./scaling";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ActivityName, KubeObjectData, ObjectStatus } from "../status/index";
import type { MachineClusterInput } from "./context";
import type { ReplicasSetBy } from "./replica-cells";
import type { OfferedScaling, ScaledKind, ScaledRow, ScaleFacts, Scaling } from "./scaling";

// The cases of SPEC-0018, "Tests", U3, for the kinds of the workers: who may be scaled, on every object of the fixtures
// and on copies with one thing changed, and each row of "What the form refuses" and of "What the confirmation says" that
// names these kinds.

const KINDS: readonly ScaledKind[] = ["MachineDeployment", "MachineSet", "MachinePool"];

const SETS = new Map(STATES.map((state) => [state, new ObjectSet(state, fixtureSet(state))]));

const OWNER = "Its MachineDeployment sets this number back. Scale the MachineDeployment.";
const NO_ENTRY = "The topology of its Cluster has no entry for it.";
const NOT_READ = "Its Cluster was not read, so who sets this number is not known.";
const UNSET = "The topology of the Cluster leaves this number unset, and does not put it back.";

interface Options {
  readonly change?: (object: KubeObject) => KubeObject;
  /** Undefined takes the Cluster of the set. */
  readonly cluster?: MachineClusterInput;
  readonly row?: Partial<ScaledRow>;
}

function objectIn(state: string, kind: ScaledKind, name: string): KubeObject {
  const found = SETS.get(state)?.named(kind, name);

  if (found === undefined) throw new Error(`No ${kind} ${name} in ${state}`);
  return found;
}

/** The answers of the row Desired, by the rule of each kind, as its details compute them. */
function setByOf(kind: ScaledKind, object: KubeObjectData, cluster: MachineClusterInput): ReplicasSetBy {
  switch (kind) {
    case "MachineDeployment":
      return replicasSetByTopology(object, cluster, MACHINE_DEPLOYMENT_WORKERS);
    case "MachineSet":
      return replicasSetByOwner(
        object,
        ownersOf(object).some((owner) => owner.controller && owner.kind === "MachineDeployment"),
      );
    case "MachinePool":
      return replicasSetBy(object, cluster);
  }
}

function clusterIn(state: string, object: KubeObject): MachineClusterInput {
  const found = SETS.get(state)?.clusterOf(object);

  return found === undefined ? "not-found" : ({ object: found } as unknown as MachineClusterInput);
}

function scalingIn(state: string, kind: ScaledKind, name: string, options: Options = {}): Scaling {
  const set = SETS.get(state) as ObjectSet;
  const original = objectIn(state, kind, name);
  const changed = options.change?.(original) ?? original;
  const cluster = options.cluster ?? clusterIn(state, original);
  const object = changed as unknown as KubeObjectData;
  const status = set.with(original, changed).statusOf(changed, CAPTURE);

  return scalingOf(
    object,
    {
      kind,
      status,
      setBy: setByOf(kind, object, cluster),
      unit: "Machines",
      controlPlane: undefined,
      gone: false,
      ...options.row,
    },
    cluster,
  );
}

function offeredIn(state: string, kind: ScaledKind, name: string, options: Options = {}): OfferedScaling {
  const scaling = scalingIn(state, kind, name, options);

  if (scaling.state !== "offered") throw new Error(`${kind} ${name} is ${JSON.stringify(scaling)}`);
  return scaling;
}

const answerOf = (scaling: Scaling) => (scaling.state === "off" ? scaling.why : scaling.state);

const DELETED = "2025-12-31T23:59:00Z";
const deleted = <T extends object>(object: T): T => withMetadata(object, { deletionTimestamp: DELETED });
const annotated = (annotations: Record<string, string>) => (object: KubeObject) =>
  withMetadata(object, { annotations });

// One object of each kind that is offered, and that no topology owns.
const OFFERED: Readonly<Record<ScaledKind, readonly [state: string, kind: ScaledKind, name: string]>> = {
  MachineDeployment: ["without-topology", "MachineDeployment", "freelens-capi-without-topology-md-0"],
  MachineSet: ["no-status", "MachineSet", "freelens-capi-no-status-set"],
  MachinePool: ["no-status", "MachinePool", "freelens-capi-no-status-mp-0"],
};

// One object of each kind of a topology whose number it sets, and one whose number it leaves unset.
const SET_BY_TOPOLOGY = [
  ["healthy", "MachineDeployment", "freelens-capi-healthy-md-0-m9x7h"],
  ["machine-pools", "MachinePool", "freelens-capi-machine-pools-mp-0-th24z"],
] as const;
const LEFT_UNSET = [
  ["scaling-up-held", "MachineDeployment", "freelens-capi-scaling-up-held-md-0-fn7vm"],
  ["machine-pool-states", "MachinePool", "freelens-capi-pool-states-two-versions-b5n8k"],
] as const;

const REVISIONS_OF = "freelens-capi-without-topology-md-0";
const controlledSet = SETS.get("without-topology")
  ?.ofKind("MachineSet")
  .find((set) => set.metadata.ownerReferences?.some((owner) => owner.name === REVISIONS_OF))?.metadata.name as string;

describe("who may be scaled, on the objects of every set of the fixtures (P1 to P4)", () => {
  const answers = [...SETS].flatMap(([state, set]) =>
    KINDS.flatMap((kind) =>
      set
        .ofKind(kind)
        .map(({ metadata: { name } }) => ({ state, kind, name, answer: answerOf(scalingIn(state, kind, name)) })),
    ),
  );
  const countsOf = (kind: ScaledKind) => {
    const counts: Record<string, number> = {};

    for (const each of answers.filter((one) => one.kind === kind)) counts[each.answer] = (counts[each.answer] ?? 0) + 1;
    return counts;
  };

  it("answers for each kind as many times as the sets hold it", () => {
    expect(Object.fromEntries(KINDS.map((kind) => [kind, countsOf(kind)]))).toEqual({
      MachineDeployment: { none: 24, offered: 14 },
      MachineSet: { [OWNER]: 40, offered: 3 },
      MachinePool: { none: 4, offered: 8, [NO_ENTRY]: 1 },
    });
  });

  it("offers the objects that no topology sets, by their names", () => {
    expect(
      answers
        .filter(({ answer, kind }) => answer === "offered" && kind !== "MachineDeployment")
        .map(({ name }) => name),
    ).toEqual([
      "freelens-capi-bootstrap-content-mp-0",
      "freelens-capi-health-check-states-workers",
      "freelens-capi-pool-states-autoscaled",
      "freelens-capi-pool-states-many",
      "freelens-capi-pool-states-no-machine-yet",
      "freelens-capi-pool-states-paused",
      "freelens-capi-pool-states-provisioning",
      "freelens-capi-pool-states-two-versions-b5n8k",
      "freelens-capi-without-node-without-node",
      "freelens-capi-no-status-set",
      "freelens-capi-no-status-mp-0",
    ]);
  });
});

describe("the button (P4, 'Who owns the number')", () => {
  it.each(SET_BY_TOPOLOGY)("is not there in %s for the %s %s, whose topology sets the number", (...of) => {
    expect(scalingIn(...of)).toMatchObject({ state: "none", object: { kind: of[1], name: of[2] } });
  });

  it.each(LEFT_UNSET)("is on in %s for the %s %s, whose topology leaves the number unset", (...of) => {
    expect(offeredIn(...of).facts.writers).toEqual([UNSET]);
  });

  it.each(Object.values(OFFERED))("is on in %s for the %s %s, which nothing else sets", (...of) => {
    expect(offeredIn(...of).facts.writers).toEqual([]);
  });

  it.each(LEFT_UNSET)("is off in %s for the %s %s, while its Cluster loads, or was not read", (...of) => {
    expect(answerOf(scalingIn(...of, { cluster: "pending" }))).toBe("Its Cluster is still loading.");
    for (const cluster of ["not-read", "held-back", "not-served", "not-found"] as MachineClusterInput[]) {
      expect(answerOf(scalingIn(...of, { cluster })), String(cluster)).toBe(NOT_READ);
    }
  });

  it.each(Object.values(OFFERED))("is on in %s for the %s %s, whatever the read of its Cluster", (...of) => {
    for (const cluster of ["pending", "not-read", "not-found"] as MachineClusterInput[]) {
      expect(answerOf(scalingIn(...of, { cluster })), String(cluster)).toBe("offered");
    }
  });

  it.each([
    [...LEFT_UNSET[0], MACHINE_DEPLOYMENT_WORKERS.nameLabel],
    [...LEFT_UNSET[1], "topology.cluster.x-k8s.io/pool-name"],
  ] as const)("is off in %s for the %s %s, once the topology has no entry of its label", (state, kind, name, label) => {
    const change = (object: KubeObject) =>
      withMetadata(object, { labels: { ...object.metadata.labels, [label]: "no-such-entry" } });

    expect(answerOf(scalingIn(state, kind, name, { change }))).toBe(NO_ENTRY);
  });

  it("is off for a MachineSet that a MachineDeployment controls, and on for one that has the label of a topology alone", () => {
    expect(answerOf(scalingIn("without-topology", "MachineSet", controlledSet))).toBe(OWNER);
    expect(
      answerOf(
        scalingIn(...OFFERED.MachineSet, {
          change: (object) => withMetadata(object, { labels: { "topology.cluster.x-k8s.io/owned": "" } }),
          cluster: "pending",
        }),
      ),
    ).toBe("offered");
  });

  it.each(Object.values(OFFERED))("is off in %s for the %s %s, once it or its Cluster is being deleted", (...of) => {
    const [state, kind, name] = of;
    const cluster = clusterIn(state, objectIn(state, kind, name));

    if (typeof cluster !== "object") throw new Error("The Cluster is not in the set");
    expect(answerOf(scalingIn(...of, { change: deleted }))).toBe(`The ${kind} is being deleted.`);
    expect(answerOf(scalingIn(...of, { cluster: { object: deleted(cluster.object) } }))).toBe(
      "Its Cluster is being deleted.",
    );
  });

  it.each(Object.values(OFFERED))("is off in %s for the %s %s, once its store lost it", (...of) => {
    expect(scalingIn(...of, { row: { gone: true } })).toMatchObject({
      state: "off",
      why: `The ${of[1]} is not there any more.`,
      gone: true,
    });
  });

  it("says one reason alone when two hold: gone, then who sets the number, then a deletion", () => {
    const gone = { row: { gone: true } };

    // An object with no button gains none by being gone, or deleted.
    expect(scalingIn(...SET_BY_TOPOLOGY[0], gone).state).toBe("none");
    expect(scalingIn(...SET_BY_TOPOLOGY[0], { change: deleted }).state).toBe("none");
    expect(answerOf(scalingIn(...LEFT_UNSET[0], { ...gone, cluster: "pending" }))).toBe(
      "The MachineDeployment is not there any more.",
    );
    expect(answerOf(scalingIn(...LEFT_UNSET[0], { change: deleted, cluster: "pending" }))).toBe(
      "Its Cluster is still loading.",
    );
    expect(answerOf(scalingIn("without-topology", "MachineSet", controlledSet, { change: deleted }))).toBe(OWNER);
    expect(answerOf(scalingIn("without-topology", "MachineSet", controlledSet, gone))).toBe(
      "The MachineSet is not there any more.",
    );
  });
});

describe("what a scaling is offered with (P3)", () => {
  it.each([
    [...OFFERED.MachineDeployment, "machinedeployments", 2],
    [...OFFERED.MachineSet, "machinesets", 1],
    [...OFFERED.MachinePool, "machinepools", 1],
  ] as const)("in %s, for the %s %s, is the object itself, and its number", (state, kind, name, resource, from) => {
    const {
      object,
      target,
      from: found,
    } = offeredIn(state, kind, name, {
      change: (each) => withMetadata(each, { uid: "uid-1" }),
    });
    const namespace = `freelens-capi-${state}`;

    expect(target).toEqual({
      group: "cluster.x-k8s.io",
      version: "v1beta2",
      resource,
      kind,
      namespace,
      name,
      uid: "uid-1",
    });
    expect(object).toEqual({ kind, namespace, name, cluster: namespace });
    expect(found).toBe(from);
  });

  it("has null for a number that is not set, and the version that the object has", () => {
    const scaling = offeredIn(...OFFERED.MachineDeployment, {
      change: (object) => ({ ...withSpec(object, { replicas: undefined }), apiVersion: "cluster.x-k8s.io/v1beta3" }),
    });

    expect(scaling.from).toBeNull();
    expect(scaling.target).toMatchObject({ group: "cluster.x-k8s.io", version: "v1beta3" });
  });
});

describe("the facts of the confirmation (P7)", () => {
  const PLAIN: ScaleFacts = {
    unit: "Machines",
    paused: false,
    rollingOut: false,
    rolloutPaused: false,
    controlPlane: undefined,
    nodeDrainSeconds: undefined,
    deletionOrder: "Random",
    bounds: undefined,
    writers: [],
  };
  const doing = (...names: ActivityName[]) =>
    ({ activities: { state: "read", activities: names.map((name) => ({ name })) } }) as unknown as ObjectStatus;

  it.each(Object.values(OFFERED))("are plain in %s for the %s %s", (...of) => {
    expect(offeredIn(...of).facts).toEqual(PLAIN);
  });

  it("are, on the states of the fixtures, what the status model says of the object", () => {
    const factsIn = (...of: Parameters<typeof offeredIn>) => offeredIn(...of).facts;
    const rollouts = "rollout-states";

    expect(factsIn(rollouts, "MachineDeployment", "freelens-capi-rollout-states-paused")).toEqual({
      ...PLAIN,
      rolloutPaused: true,
    });
    // Its `RollingOut` is True, and the model reports no rollout under OnDelete.
    expect(factsIn(rollouts, "MachineDeployment", "freelens-capi-rollout-states-on-delete")).toEqual(PLAIN);
    expect(factsIn(rollouts, "MachineDeployment", "freelens-capi-rollout-states-percentages")).toEqual({
      ...PLAIN,
      bounds: { text: "Autoscaler bounds: 1 to 5", min: 1, max: 5 },
    });
    expect(factsIn("machine-pool-states", "MachinePool", "freelens-capi-pool-states-autoscaled")).toEqual({
      ...PLAIN,
      bounds: { text: "Autoscaler bounds: 2 to 6", min: 2, max: 6 },
      writers: ["It is marked as set outside Cluster API: external-autoscaler, which can write it again."],
    });
    expect(factsIn("machine-pool-states", "MachinePool", "freelens-capi-pool-states-paused")).toEqual({
      ...PLAIN,
      paused: true,
    });
    // By `spec.paused` of its Cluster, which the object does not hold.
    expect(factsIn("kamaji-paused", "MachineDeployment", "freelens-capi-kamaji-paused-md-0")).toEqual({
      ...PLAIN,
      paused: true,
    });
    // The one that rolls out belongs to a topology that sets its number: without its label, nothing does.
    expect(
      factsIn("rolling-out", "MachineDeployment", "freelens-capi-rolling-out-md-0-t96dp", {
        change: (object) => withMetadata(object, { labels: {} }),
      }).rollingOut,
    ).toBe(true);
  });

  it.each([
    [["Provisioning"], "provisioning"],
    [["Upgrading"], "upgrading"],
    [["Provisioning", "Upgrading"], "provisioning"],
    [["Rolling out", "Scaling up"], undefined],
  ] as const)("say of a control plane that is %j: %s", (activities, word) => {
    const row = { controlPlane: doing(...activities) };

    expect(offeredIn(...OFFERED.MachineDeployment, { row }).facts.controlPlane).toBe(word);
  });

  it.each(Object.values(OFFERED))(
    "hold in %s, for the %s %s, the limit of the drain and the order of a deletion",
    (...of) => {
      const change = (object: KubeObject) =>
        withSpec(object, {
          deletion: { order: "Newest" },
          template: { spec: { deletion: { nodeDrainTimeoutSeconds: 600 } } },
        });

      expect(offeredIn(...of, { change }).facts).toMatchObject({ nodeDrainSeconds: 600, deletionOrder: "Newest" });
    },
  );

  it("have no number for a bound that is no whole number, or that is not there", () => {
    const boundsOf = (annotations: Record<string, string>) =>
      offeredIn(...OFFERED.MachineSet, { change: annotated(annotations) }).facts.bounds;

    expect(boundsOf({ [AUTOSCALER_MIN]: "some", [AUTOSCALER_MAX]: "7" })).toEqual({
      text: "Autoscaler bounds: some to 7",
      min: undefined,
      max: 7,
    });
    expect(boundsOf({ [AUTOSCALER_MIN]: "2" })).toMatchObject({ min: 2, max: undefined });
  });

  it("name every writer, the topology first, then what is outside, then the last manager (G3)", () => {
    const managedFields = [{ manager: "another-tool", time: DELETED, fieldsV1: { "f:spec": { "f:replicas": {} } } }];
    const LAST = "another-tool wrote this number last, and can write it again.";

    expect(
      offeredIn(...LEFT_UNSET[1], {
        change: (object) => withMetadata(object, { managedFields, annotations: { [REPLICAS_MANAGED_BY]: "a-tool" } }),
      }).facts.writers,
    ).toEqual([UNSET, "It is marked as set outside Cluster API: a-tool, which can write it again.", LAST]);
    for (const of of Object.values(OFFERED)) {
      expect(offeredIn(...of, { change: (object) => withMetadata(object, { managedFields }) }).facts.writers).toEqual([
        LAST,
      ]);
    }
  });

  it("read the mark of a number set outside as the row Desired does, for a MachinePool alone", () => {
    const writersOf = (kind: ScaledKind, value: string) =>
      offeredIn(...OFFERED[kind], { change: annotated({ [REPLICAS_MANAGED_BY]: value }) }).facts.writers;

    expect(writersOf("MachinePool", "")).toEqual([
      "It is marked as set outside Cluster API, and what sets it can write it again.",
    ]);
    expect(writersOf("MachinePool", "false")).toEqual([]);
    expect(writersOf("MachineDeployment", "a-tool")).toEqual([]);
    expect(writersOf("MachineSet", "a-tool")).toEqual([]);
  });
});

describe("the plan of a scaling", () => {
  const facts = (more: Partial<ScaleFacts> = {}): ScaleFacts => ({
    unit: "Machines",
    paused: false,
    rollingOut: false,
    rolloutPaused: false,
    controlPlane: undefined,
    nodeDrainSeconds: undefined,
    deletionOrder: "Random",
    bounds: undefined,
    writers: [],
    ...more,
  });
  const offer = (kind: ScaledKind, from: number | null, more: Partial<ScaleFacts> = {}): OfferedScaling => ({
    ...offeredIn(...OFFERED[kind]),
    from,
    facts: facts(more),
  });
  const plan = (kind: ScaledKind, from: number | null, to: number, more?: Partial<ScaleFacts>) =>
    scalePlanOf(offer(kind, from, more), String(to));

  const NOT_WHOLE = "Write a whole number, 0 or more.";
  const NO_LIMIT = "The Node of each is drained first, with no limit of time.";
  const PAUSED = (kind: string) =>
    `The ${kind} is paused, by itself or with its Cluster: the number is written, and nothing moves until the pause ends.`;
  const NOTHING_LEFT = (kind: string) => `Nothing is left of this ${kind}: its workloads have no Node of it to run on.`;
  const ROLLOUT = "A rollout is on, and goes on with the new number.";
  const FEWER = "This can leave fewer Machines available than maxUnavailable allows.";
  const deletedWords = (count: string, order = "Random") =>
    `${count}: first those marked to go first, then those updating in place, then the unhealthy ones, then by the order ${order}.`;

  describe("refuses, with its words (P5, 'What the form refuses')", () => {
    it.each(["", " ", "-1", "2.5", "1e3", "0x10", "+4", "three", "2147483648", "99999999999999999999"])(
      "%j, which is no whole number that Kubernetes holds",
      (typed) => {
        for (const kind of KINDS) {
          expect(scalePlanOf(offer(kind, 3), typed)).toMatchObject({
            problem: NOT_WHOLE,
            then: [],
            notUndone: [],
            confirm: "Scale",
          });
        }
      },
    );

    it("the number of now", () => {
      for (const kind of KINDS) {
        for (const typed of ["3", " 3 ", "03"]) {
          expect(scalePlanOf(offer(kind, 3), typed), typed).toMatchObject({
            problem: "It is the number of now.",
            then: [],
            confirm: "Scale",
          });
        }
      }
      expect(plan("MachineDeployment", 0, 0).typedName).toBeUndefined();
    });

    it("nothing else", () => {
      for (const kind of KINDS) {
        for (const typed of ["0", "4", " 4 ", "2147483647"]) {
          expect(scalePlanOf(offer(kind, 3), typed), typed).not.toHaveProperty("problem");
        }
      }
    });

    it("with the write beside its words, and who else writes, so that the confirmation follows the value of now", () => {
      const scaling = offer("MachineSet", 3, {
        writers: [UNSET],
        bounds: { text: "Autoscaler bounds: 4 to 5", min: 4, max: 5 },
      });

      for (const typed of ["", "3"]) {
        const { writes, others } = scalePlanOf(scaling, typed);

        expect(writes).toEqual([
          {
            verb: "patch",
            target: scaling.target,
            guards: [],
            path: "/spec/replicas",
            label: "spec.replicas",
            from: 3,
            to: 3,
          },
        ]);
        expect(others).toEqual([UNSET, "Autoscaler bounds: 4 to 5. An autoscaler that runs can change it again."]);
      }
    });
  });

  it.each(KINDS)("writes one field of a %s, from the number of now to the one typed, with no guard (P3)", (kind) => {
    const scaling = offer(kind, 2);
    const write = { verb: "patch", target: scaling.target, guards: [], path: "/spec/replicas", label: "spec.replicas" };

    expect(scalePlanOf(scaling, "5").writes).toEqual([{ ...write, from: 2, to: 5 }]);
    expect(scalePlanOf({ ...scaling, from: null }, "5").writes).toEqual([{ ...write, from: null, to: 5 }]);
  });

  it.each(["MachineDeployment", "MachineSet"] as const)("says what a %s creates and deletes (P7)", (kind) => {
    expect(plan(kind, 2, 5).then).toEqual(["3 more Machines are created, all together."]);
    expect(plan(kind, 2, 3).then).toEqual(["1 more Machine is created."]);
    expect(plan(kind, 5, 2).then).toEqual([deletedWords("3 Machines are deleted, all together"), NO_LIMIT]);
    expect(plan(kind, 5, 4, { deletionOrder: "Oldest" }).then).toEqual([
      deletedWords("1 Machine is deleted", "Oldest"),
      NO_LIMIT,
    ]);
  });

  it("says what the provider of a MachinePool adds and removes, in the word of what it counts, with no drain", () => {
    expect(plan("MachinePool", 2, 5).then).toEqual(["The infrastructure provider adds 3 Machines."]);
    expect(plan("MachinePool", 2, 3).then).toEqual(["The infrastructure provider adds 1 Machine."]);
    expect(plan("MachinePool", 5, 2, { nodeDrainSeconds: 60 }).then).toEqual([
      "The infrastructure provider removes 3 Machines, and chooses which.",
    ]);
    expect(plan("MachinePool", 5, 4, { unit: "replicas" }).then).toEqual([
      "The infrastructure provider removes 1 replica, and chooses which.",
    ]);
  });

  it.each([
    [undefined, NO_LIMIT],
    [0, NO_LIMIT],
    [600, "The Node of each is drained first, for 10 minutes at most."],
    [60, "The Node of each is drained first, for 1 minute at most."],
    [90, "The Node of each is drained first, for 90 seconds at most."],
    [1, "The Node of each is drained first, for 1 second at most."],
  ])("says of a drain with the limit %s: %s (F14)", (nodeDrainSeconds, words) => {
    expect(plan("MachineDeployment", 3, 2, { nodeDrainSeconds }).then[1]).toBe(words);
    expect(plan("MachineSet", 3, 2, { nodeDrainSeconds }).then[1]).toBe(words);
  });

  it("says that the control plane holds new Machines back, going up, for the kinds that make Machines (F12)", () => {
    for (const controlPlane of ["provisioning", "upgrading"] as const) {
      const words = `The control plane is ${controlPlane}: new Machines can wait until it is done.`;

      expect(plan("MachineDeployment", 1, 2, { controlPlane }).then).toContain(words);
      expect(plan("MachineSet", 1, 2, { controlPlane }).then).toContain(words);
      expect(plan("MachinePool", 1, 2, { controlPlane }).then).not.toContain(words);
      expect(plan("MachineDeployment", 2, 1, { controlPlane }).then).not.toContain(words);
    }
  });

  it("says what a rollout has to do with it, for a MachineDeployment alone", () => {
    expect(plan("MachineDeployment", 1, 2, { rollingOut: true }).then).toEqual(["1 more Machine is created.", ROLLOUT]);
    expect(plan("MachineDeployment", 2, 1, { rollingOut: true }).then.slice(2)).toEqual([FEWER, ROLLOUT]);
    expect(plan("MachineDeployment", 1, 2, { rolloutPaused: true }).then.slice(1)).toEqual([
      "Its rollout is paused. Its scaling is not.",
    ]);
    for (const kind of ["MachineSet", "MachinePool"] as const) {
      expect(plan(kind, 2, 1, { rollingOut: true, rolloutPaused: true }).then).toEqual(plan(kind, 2, 1).then);
    }
  });

  it.each(KINDS)("says of a %s that goes to 0 what is left, and asks for its name (P8)", (kind) => {
    const toNone = plan(kind, 2, 0);

    expect(toNone.writes).toMatchObject([{ from: 2, to: 0 }]);
    expect(toNone.then.at(-1)).toBe(NOTHING_LEFT(kind));
    expect(toNone.typedName).toBe(OFFERED[kind][2]);
    expect(plan(kind, 2, 1).then).not.toContain(NOTHING_LEFT(kind));
    expect(plan(kind, 2, 1).typedName).toBeUndefined();
    expect(plan(kind, 0, 2).typedName).toBeUndefined();
  });

  it.each(KINDS)("says of a %s that is paused that the number waits, up and down", (kind) => {
    expect(plan(kind, 1, 2, { paused: true }).then.at(-1)).toBe(PAUSED(kind));
    expect(plan(kind, 2, 1, { paused: true }).then.at(-1)).toBe(PAUSED(kind));
  });

  it("says nothing of what a rollout does while the object or its Cluster is paused, which stops both (F13)", () => {
    for (const rollout of [{ rollingOut: true }, { rolloutPaused: true }]) {
      expect(plan("MachineDeployment", 1, 2, { paused: true, ...rollout }).then).toEqual([
        "1 more Machine is created.",
        PAUSED("MachineDeployment"),
      ]);
    }
  });

  it.each([
    ["paused", { paused: true }, PAUSED("MachineDeployment")],
    ["not paused", {}, ROLLOUT],
  ])("keeps the order of the lines when all the others hold, %s", (_, more, last) => {
    const all = { rollingOut: true, nodeDrainSeconds: 120, controlPlane: "upgrading", ...more } as const;

    expect(plan("MachineDeployment", 2, 0, all).then).toEqual([
      deletedWords("2 Machines are deleted, all together"),
      "The Node of each is drained first, for 2 minutes at most.",
      FEWER,
      NOTHING_LEFT("MachineDeployment"),
      last,
    ]);
    expect(plan("MachineDeployment", 0, 2, all).then).toEqual([
      "2 more Machines are created, all together.",
      "The control plane is upgrading: new Machines can wait until it is done.",
      last,
    ]);
  });

  it.each(KINDS)("counts a number of a %s that is not set from 0, which never shrinks", (kind) => {
    expect(plan(kind, null, 2)).toMatchObject({ then: plan(kind, 0, 2).then, notUndone: [], confirm: "Scale to 2" });
    expect(plan(kind, null, 0)).toMatchObject({ then: [NOTHING_LEFT(kind)], notUndone: [], confirm: "Scale to 0" });
    expect(plan(kind, null, 0)).not.toHaveProperty("typedName");
    expect(plan(kind, null, 0)).not.toHaveProperty("problem");
  });

  it("names who else writes, then the autoscaler, with the number that is past either of its bounds", () => {
    const bounds = { text: "Autoscaler bounds: 1 to 5", min: 1, max: 5 };
    const words = "Autoscaler bounds: 1 to 5. An autoscaler that runs can change it again.";

    for (const kind of KINDS) {
      const others = (to: number, more: Partial<ScaleFacts>) => plan(kind, 3, to, more).others;

      expect(others(4, {})).toEqual([]);
      expect(others(4, { bounds, writers: [UNSET] })).toEqual([UNSET, words]);
      expect(others(5, { bounds })).toEqual([words]);
      expect(others(1, { bounds })).toEqual([words]);
      expect(others(7, { bounds })).toEqual([`${words} 7 is outside its bounds.`]);
      expect(others(0, { bounds })).toEqual([`${words} 0 is outside its bounds.`]);
      expect(others(7, { bounds: { text: bounds.text } })).toEqual([words]);
    }
  });

  it.each(KINDS)("says what is not undone of a %s, going down alone", (kind) => {
    expect(plan(kind, 3, 2).notUndone).toEqual([
      "A higher number later makes new Machines: one that is being deleted does not come back.",
    ]);
    // In the word of what the object counts (SPEC-0010, P4).
    expect(plan(kind, 3, 2, { unit: "replicas" }).notUndone).toEqual([
      "A higher number later makes new replicas: one that is being deleted does not come back.",
    ]);
    expect(plan(kind, 2, 3).notUndone).toEqual([]);
  });

  it.each(KINDS)("asks for the number of a %s in the button and in its notification (G7)", (kind) => {
    const of = `${kind} ${OFFERED[kind][2]}`;

    expect(plan(kind, 2, 5)).toMatchObject({
      confirm: "Scale to 5",
      accepted: `Asked for 5 Machines for ${of}. Its details show how far it is.`,
      acceptedLate: `The cluster has the number: 5 Machines are asked for ${of}.`,
    });
    expect(plan(kind, 2, 1, { unit: "replicas" })).toMatchObject({
      accepted: `Asked for 1 replica for ${of}. Its details show how far it is.`,
      acceptedLate: `The cluster has the number: 1 replica is asked for ${of}.`,
    });
  });

  it("writes nothing once the object is not offered any more, and says why", () => {
    const nothing = { writes: [], then: [], others: [], notUndone: [], confirm: "Scale" };
    const [state, kind, name] = OFFERED.MachineSet;

    expect(scalePlanOf(scalingIn(state, kind, name, { row: { gone: true } }), "5")).toMatchObject({
      ...nothing,
      gone: "The MachineSet is not there any more.",
    });
    expect(scalePlanOf(scalingIn(state, kind, name, { row: { gone: true } }), "5")).not.toHaveProperty("problem");
    expect(scalePlanOf(scalingIn(state, kind, name, { change: deleted }), "5")).toMatchObject({
      ...nothing,
      problem: "The MachineSet is being deleted.",
    });
    expect(scalePlanOf(scalingIn(state, kind, name, { change: deleted }), "5")).not.toHaveProperty("gone");
    expect(scalePlanOf(scalingIn(...SET_BY_TOPOLOGY[0]), "5")).toMatchObject({
      ...nothing,
      problem: "The topology of the Cluster sets this number now.",
    });
  });
});

it("says the number of now beside the field (P5)", () => {
  expect([3, 0, null].map(numberOfNow)).toEqual(["3 now", "0 now", "not set now"]);
});

import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { withMetadata, withSpec, withStatus } from "../../../test/status-objects";
import { CONTROL_PLANE, ObjectSet } from "../../../test/status-views";
import { hostObjects, RESOLVED, sourceOf } from "../../../test/view-sources";
import { clusterStatusesOf } from "./action-facts";
import { controlPlaneRowOf, listedControlPlanesOf, StatusMemo } from "./context";
import { replicasSetBy as controlPlaneSetBy } from "./control-plane-cells";
import { REPLICAS_MANAGED_BY, replicasSetBy } from "./machine-pool-cells";
import { fieldsOf, ownersOf } from "./objects";
import {
  AUTOSCALER_MAX,
  AUTOSCALER_MIN,
  MACHINE_DEPLOYMENT_WORKERS,
  replicasSetByOwner,
  replicasSetByTopology,
} from "./replica-cells";
import { REVISION_ANNOTATION } from "./revisions";
import { controlPlaneScalingOf, goneScaling, numberOfNow, scalePlanOf, scalingFrom, scalingOf } from "./scaling";
import { controlPlaneNodeUnit } from "./tree-cells";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { KubeObjectData } from "../status/index";
import type { NewMachineHold } from "./action-facts";
import type { MachineClusterInput } from "./context";
import type { ResolvedReference } from "./references";
import type { ReplicasSetBy } from "./replica-cells";
import type { PausedSets } from "./rollout-pause";
import type { OfferedScaling, ScaledControlPlane, ScaledKind, ScaledRow, ScaleFacts, Scaling } from "./scaling";

// The cases of SPEC-0018, "Tests", U3: who may be scaled, on every object of the fixtures and on copies with one thing
// changed, and each row of "What the form refuses" and of "What the confirmation says"; the kinds of the workers first,
// then the number that a topology sets, then the control planes.

const KINDS: readonly ScaledKind[] = ["MachineDeployment", "MachineSet", "MachinePool"];

const SETS = new Map(STATES.map((state) => [state, new ObjectSet(state, fixtureSet(state))]));

const OWNER = "Its MachineDeployment sets this number back. Scale the MachineDeployment.";
const NO_ENTRY = "The topology of its Cluster has no entry for it.";
const NOT_READ = "Its Cluster was not read, so who sets this number is not known.";
const SET = (kind: string) =>
  `The topology of the Cluster sets it, so it is written there, and the topology gives it to the ${kind}.`;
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
/** Who else writes the number, as the confirmation says it. */
const othersOf = (scaling: Scaling) => scalePlanOf(scaling, "7").others;
/** The same, which tells a number that is written in the topology of the Cluster. */
const placeOf = (scaling: Scaling) =>
  scaling.state === "offered" && scaling.target.kind === "Cluster" ? "in the topology" : answerOf(scaling);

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

// The one under OnDelete that is offered, whose 2 Machines are of an older template.
const OFFERED_ON_DELETE: readonly [state: string, kind: ScaledKind, name: string] = [
  "rollout-states",
  "MachineDeployment",
  "freelens-capi-rollout-states-on-delete",
];

// One object of each kind of a topology whose number it sets, and one whose number it leaves unset.
const SET_BY_TOPOLOGY = [
  ["healthy", "MachineDeployment", "freelens-capi-healthy-md-0-m9x7h"],
  ["machine-pools", "MachinePool", "freelens-capi-machine-pools-mp-0-th24z"],
] as const;
const LEFT_UNSET = [
  ["scaling-up-held", "MachineDeployment", "freelens-capi-scaling-up-held-md-0-fn7vm"],
  ["machine-pool-states", "MachinePool", "freelens-capi-pool-states-two-versions-b5n8k"],
] as const;

// What can hold a new Machine back, beside a control plane that is provisioning or upgrading.
const UPGRADE = { state: "upgrade-waits", to: "v1.37.0" } as const;
const BEHIND = { state: "versions", own: "v1.36.4", plane: "v1.37.0" } as const;
const OLDER_VERSION = { ...BEHIND, state: "older-version" } as const;
const OLDER_AND_TEMPLATE = { ...OLDER_VERSION, templateToo: true } as const;

// A Machine of kubeadm joins a control plane of its own minor version alone.
const BY_KUBEADM = { configRef: { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfigTemplate", name: "md" } };
/** A MachineSet of a MachineDeployment, by its revision, the number that it asks for and its version. */
const setOf = (revision: string, replicas: number, version = "v1.37.0") => ({
  set: {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "MachineSet",
    // The one of a higher revision is made later.
    metadata: {
      creationTimestamp: `2025-12-31T23:0${revision}:00Z`,
      annotations: { [REVISION_ANNOTATION]: revision },
    },
    spec: { replicas, template: { spec: { version, bootstrap: BY_KUBEADM } } },
  } as unknown as KubeObjectData,
});

const REVISIONS_OF = "freelens-capi-without-topology-md-0";
const controlledSet = SETS.get("without-topology")
  ?.ofKind("MachineSet")
  .find((set) => set.metadata.ownerReferences?.some((owner) => owner.name === REVISIONS_OF))?.metadata.name as string;

describe("who may be scaled, on the objects of every set of the fixtures (P1 to P4)", () => {
  const answers = [...SETS].flatMap(([state, set]) =>
    KINDS.flatMap((kind) =>
      set
        .ofKind(kind)
        .map(({ metadata: { name } }) => ({ state, kind, name, answer: placeOf(scalingIn(state, kind, name)) })),
    ),
  );
  const countsOf = (kind: ScaledKind) => {
    const counts: Record<string, number> = {};

    for (const each of answers.filter((one) => one.kind === kind)) counts[each.answer] = (counts[each.answer] ?? 0) + 1;
    return counts;
  };

  it("answers for each kind as many times as the sets hold it", () => {
    expect(Object.fromEntries(KINDS.map((kind) => [kind, countsOf(kind)]))).toEqual({
      // The one that is being deleted is of a topology too.
      MachineDeployment: { "in the topology": 23, offered: 14, "The MachineDeployment is being deleted.": 1 },
      MachineSet: { [OWNER]: 40, offered: 3 },
      MachinePool: { "in the topology": 4, offered: 8, [NO_ENTRY]: 1 },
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
  it.each(SET_BY_TOPOLOGY)("is on in %s for the %s %s, whose topology sets the number", (...of) => {
    expect(offeredIn(...of)).toMatchObject({ object: { kind: of[1], name: of[2] }, facts: { writers: [SET(of[1])] } });
  });

  it.each(SET_BY_TOPOLOGY)("is off in %s for the %s %s as for any other, whose Cluster it needs", (...of) => {
    const [state, kind, name] = of;
    const { object: cluster } = clusterIn(state, objectIn(state, kind, name)) as { readonly object: KubeObject };

    expect(answerOf(scalingIn(...of, { cluster: "pending" }))).toBe("Its Cluster is still loading.");
    expect(answerOf(scalingIn(...of, { cluster: "not-found" }))).toBe(NOT_READ);
    expect(answerOf(scalingIn(...of, { change: deleted }))).toBe(`The ${kind} is being deleted.`);
    expect(
      answerOf(scalingIn(...of, { cluster: { object: deleted(cluster) } as unknown as MachineClusterInput })),
    ).toBe("Its Cluster is being deleted.");
    expect(scalingIn(...of, { row: { gone: true } })).toMatchObject({
      state: "off",
      why: `The ${kind} is not there any more.`,
      gone: true,
    });
  });

  it.each(SET_BY_TOPOLOGY)(
    "in %s for the %s %s, a confirmation that is open tells a Cluster that is gone from one that was not read",
    (...of) => {
      const opened = offeredIn(...of);
      const gone = scalingIn(...of, { cluster: "not-found" });

      expect(scalePlanOf(gone, "9", opened)).toMatchObject({ gone: "The Cluster is not there any more.", writes: [] });
      // A button that is off from the start has no Cluster that it knew.
      expect(scalePlanOf(gone, "9")).toMatchObject({ problem: NOT_READ });
      for (const cluster of ["not-read", "held-back", "not-served"] as MachineClusterInput[]) {
        const plan = scalePlanOf(scalingIn(...of, { cluster }), "9", opened);

        expect(plan, String(cluster)).toMatchObject({ problem: NOT_READ, writes: [] });
        expect(plan, String(cluster)).not.toHaveProperty("gone");
      }
      // The reason that comes first stays the one that is said.
      expect(scalePlanOf(scalingIn(...of, { cluster: "not-found", row: { gone: true } }), "9", opened).gone).toBe(
        `The ${of[1]} is not there any more.`,
      );
    },
  );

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
    // Its `RollingOut` is True, and the model reports no rollout under OnDelete, but a note.
    expect(factsIn(rollouts, "MachineDeployment", "freelens-capi-rollout-states-on-delete")).toEqual({
      ...PLAIN,
      machinesDiffer: true,
    });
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

  it("say that the number may wait for the resume of the rollouts, as their row does by the MachineSets or by the counters (F13)", () => {
    const factsWith = (
      paused: boolean,
      of: readonly [string, ScaledKind, string],
      status: object = {},
      metadata: object = {},
      sets?: PausedSets,
    ) =>
      offeredIn(...of, {
        change: (object) => ({
          ...withMetadata(withSpec(object, { paused, rollout: { strategy: { type: "OnDelete" } } }), { ...metadata }),
          status: { ...(object as { readonly status?: object }).status, ...status },
        }),
        row: { sets },
      }).facts;
    const whole = { annotations: { "cluster.x-k8s.io/paused": "" } };

    // None of its 2 Machines is up to date.
    expect(factsWith(true, OFFERED_ON_DELETE)).toEqual({ ...PLAIN, machinesDiffer: true, waitsForResume: true });
    expect(factsWith(false, OFFERED_ON_DELETE)).toEqual({ ...PLAIN, machinesDiffer: true });
    // Both are, of this one, until its counter does not say it.
    expect(factsWith(true, OFFERED.MachineDeployment)).toEqual(PLAIN);
    expect(factsWith(true, OFFERED.MachineDeployment, { upToDateReplicas: undefined })).toEqual({
      ...PLAIN,
      waitsForResume: true,
    });
    // The MachineSets say it whatever the counters do, and no fact of a rollout that is paused halfway is of this strategy.
    expect(factsWith(true, OFFERED.MachineDeployment, {}, {}, [setOf("2", 1), setOf("1", 1)])).toEqual({
      ...PLAIN,
      waitsForResume: true,
    });
    expect(factsWith(true, OFFERED.MachineDeployment, { upToDateReplicas: 0 }, {}, [])).toMatchObject({
      waitsForResume: true,
    });
    expect(
      factsWith(
        true,
        OFFERED.MachineDeployment,
        { upToDateReplicas: undefined },
        { annotations: { [REVISION_ANNOTATION]: "2" } },
        [setOf("2", 2), setOf("1", 0)],
      ),
    ).toEqual(PLAIN);
    // Paused whole it does not write them, and they say nothing of its Machines then, as the note does.
    expect(factsWith(true, OFFERED.MachineDeployment, { upToDateReplicas: undefined }, whole)).toEqual({
      ...PLAIN,
      paused: true,
    });
    expect(factsWith(true, OFFERED_ON_DELETE, {}, whole)).toEqual({
      ...PLAIN,
      paused: true,
      machinesDiffer: true,
      waitsForResume: true,
    });
  });

  // Each check has its cases in `action-facts.test.ts`.
  it.each<[state: string, kind: ScaledKind, name: string, hold: NewMachineHold | undefined]>([
    ["healthy", "MachineDeployment", "freelens-capi-healthy-md-0-m9x7h", undefined],
    ["no-status", "MachineSet", "freelens-capi-no-status-set", "provisioning"],
    ["upgrading", "MachineDeployment", "freelens-capi-upgrading-md-0-82krw", "upgrading"],
    ["topology-hook-blocked", "MachineDeployment", "freelens-capi-topology-hook-blocked-md-0-5z68p", UPGRADE],
    ["topology-deferred", "MachineDeployment", "freelens-capi-topology-deferred-md-1-h4dxw", BEHIND],
  ])("say, in %s of the %s %s, what of its control plane holds new ones back: %o", (state, kind, name, hold) => {
    const set = SETS.get(state) as ObjectSet;
    const [plane] = set.ofKind("KubeadmControlPlane", CONTROL_PLANE);
    const controlPlane = { object: plane as unknown as KubeObjectData, status: set.statusOf(plane, CAPTURE) };

    expect(offeredIn(state, kind, name, { row: { controlPlane } }).facts.controlPlane).toEqual(hold);
    // Nothing in a view that does not read it.
    expect(offeredIn(state, kind, name).facts.controlPlane).toBeUndefined();
  });

  type UnderPause = Pick<Partial<ScaleFacts>, "controlPlane" | "olderSetGrows" | "overItsNumber">;

  // The control plane of the fixture is at v1.37.0, and the number of now is 1.
  it.each<[what: string, template: string, revision: string, sets: PausedSets | undefined, says: UnderPause]>([
    ["the current one", "v1.37.0", "2", [setOf("2", 1)], {}],
    [
      "an older one, its template changed since",
      "v1.37.0",
      "",
      [setOf("1", 1, "v1.36.4")],
      { olderSetGrows: true, controlPlane: OLDER_VERSION },
    ],
    ["an older one whose version passes", "v1.38.0", "", [setOf("1", 1)], { olderSetGrows: true }],
    // The resume alone brings none then.
    [
      "an older one, its version refused and that of the template the same",
      "v1.36.4",
      "",
      [setOf("1", 1, "v1.36.4")],
      { olderSetGrows: true, controlPlane: OLDER_AND_TEMPLATE },
    ],
    [
      "an older one, its version refused and that of the template too",
      "v1.38.0",
      "2",
      [setOf("2", 1, "v1.38.0"), setOf("1", 2, "v1.36.4")],
      { olderSetGrows: true, controlPlane: OLDER_AND_TEMPLATE, overItsNumber: 2 },
    ],
    [
      "the older one, the larger of two",
      "v1.37.0",
      "2",
      [setOf("2", 1), setOf("1", 3, "v1.36.4")],
      { olderSetGrows: true, controlPlane: OLDER_VERSION, overItsNumber: 3 },
    ],
    [
      "the current one, as large as the older",
      "v1.37.0",
      "2",
      [setOf("2", 2), setOf("1", 2, "v1.36.4")],
      { overItsNumber: 3 },
    ],
    ["the current one, whose version is refused", "v1.36.4", "2", [setOf("2", 1, "v1.36.4")], { controlPlane: BEHIND }],
    [
      "the current one, whose version is refused, as large as the older",
      "v1.38.0",
      "2",
      [setOf("2", 1, "v1.38.0"), setOf("1", 1)],
      { controlPlane: { ...BEHIND, own: "v1.38.0" }, overItsNumber: 1 },
    ],
    [
      "the newest older one, with no Machine anywhere",
      "v1.37.0",
      "",
      [setOf("0", 0), setOf("1", 0, "v1.36.4")],
      { olderSetGrows: true, controlPlane: OLDER_VERSION },
    ],
    ["none, with no MachineSet yet", "v1.36.4", "", [], {}],
    ["one that is not known, with none read", "v1.36.4", "2", "not-read", {}],
    ["one that is not known, in a view that has none", "v1.36.4", "2", undefined, {}],
  ])(
    "compare, while its rollouts are paused, the version of the MachineSet that makes the new Machines: %s (F13)",
    (_what, version, revision, sets, says) => {
      const [state, name] = ["rollout-states", "freelens-capi-rollout-states-paused"];
      const set = SETS.get(state) as ObjectSet;
      const [plane] = set.ofKind("KubeadmControlPlane", CONTROL_PLANE);
      const controlPlane = { object: plane as unknown as KubeObjectData, status: set.statusOf(plane, CAPTURE) };
      const factsWith = (spec: object, more: object = {}) =>
        offeredIn(state, "MachineDeployment", name, {
          change: (object) => {
            const template = fieldsOf(fieldsOf(object.spec)?.template);

            return withStatus(
              withMetadata(
                withSpec(object, {
                  ...spec,
                  template: { ...template, spec: { ...fieldsOf(template?.spec), version } },
                }),
                { annotations: { [REVISION_ANNOTATION]: revision } },
              ),
              // What its Nodes report, which no check reads, and which can have another text.
              { versions: [{ version: "v1.36.4+provider.1", replicas: 1 }], ...more },
            );
          },
          row: { controlPlane, sets },
        }).facts;
      const underPause = ({ controlPlane: hold, olderSetGrows, overItsNumber }: ScaleFacts) => ({
        controlPlane: hold,
        olderSetGrows,
        overItsNumber,
      });

      expect(underPause(factsWith({}))).toEqual(says);
      // By the field: with no Machine that is out of date the model gives no activity.
      expect(underPause(factsWith({}, { conditions: [] }))).toEqual(says);
      // From the resume on, the current MachineSet takes the version of the template.
      expect(underPause(factsWith({ paused: false }))).toEqual(
        version === "v1.37.0" ? {} : { controlPlane: { ...BEHIND, own: version } },
      );
    },
  );

  it("say, while its rollouts are paused, what holds back the Machines of every MachineSet, read or not", () => {
    const [state, name] = ["topology-hook-blocked", "freelens-capi-topology-hook-blocked-md-0-5z68p"];
    const set = SETS.get(state) as ObjectSet;
    const [plane] = set.ofKind("KubeadmControlPlane", CONTROL_PLANE);
    const controlPlane = { object: plane as unknown as KubeObjectData, status: set.statusOf(plane, CAPTURE) };

    for (const sets of [[setOf("0", 1, "v1.35.0")], [], "pending", undefined] as const) {
      const change = (object: KubeObject) => withSpec(object, { paused: true });

      expect(offeredIn(state, "MachineDeployment", name, { change, row: { controlPlane, sets } }).facts).toMatchObject({
        controlPlane: UPGRADE,
      });
    }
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
    const outside = offeredIn(...LEFT_UNSET[1], {
      change: (object) => withMetadata(object, { managedFields, annotations: { [REPLICAS_MANAGED_BY]: "a-tool" } }),
    });
    const others = [UNSET, "It is marked as set outside Cluster API: a-tool, which can write it again."];

    expect(othersOf(outside)).toEqual([...others, LAST]);
    // Of a number that an answer gave, who wrote it is not known: all the others can write it as before.
    expect(othersOf(scalingFrom(outside, 4))).toEqual(others);
    for (const of of Object.values(OFFERED)) {
      const offered = offeredIn(...of, { change: (object) => withMetadata(object, { managedFields }) });

      expect(othersOf(offered)).toEqual([LAST]);
      expect(othersOf(scalingFrom(offered, 4))).toEqual([]);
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
  const OLDER = "With Machines of more than one MachineSet, those of the older ones can go first, whatever is marked.";
  const WAITS = "Its rollouts are paused, with Machines of an older template: it may scale only once they are resumed.";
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

  it.each<[hold: NewMachineHold, words: string]>([
    ["provisioning", "The control plane is provisioning: new Machines can wait until it is done."],
    ["upgrading", "The control plane is upgrading: new Machines can wait until it is done."],
    [UPGRADE, "The control plane waits for its upgrade to v1.37.0: new Machines can wait until it is done."],
    [BEHIND, "It is at v1.36.4 and the control plane at v1.37.0: new Machines can wait until they are the same."],
  ])(
    "says that %o holds new Machines back, going up, for the kinds that make Machines (F12)",
    (controlPlane, words) => {
      expect(plan("MachineDeployment", 1, 2, { controlPlane }).then).toEqual(["1 more Machine is created.", words]);
      expect(plan("MachineSet", 1, 2, { controlPlane }).then).toEqual(["1 more Machine is created.", words]);
      expect(plan("MachinePool", 1, 2, { controlPlane }).then).toEqual(plan("MachinePool", 1, 2).then);
      expect(plan("MachineDeployment", 2, 1, { controlPlane }).then).toEqual(plan("MachineDeployment", 2, 1).then);
    },
  );

  it("says what a rollout has to do with it, for a MachineDeployment alone", () => {
    expect(plan("MachineDeployment", 1, 2, { rollingOut: true }).then).toEqual(["1 more Machine is created.", ROLLOUT]);
    expect(plan("MachineDeployment", 2, 1, { rollingOut: true }).then.slice(3)).toEqual([FEWER, ROLLOUT]);
    expect(plan("MachineDeployment", 1, 2, { rolloutPaused: true }).then.slice(1)).toEqual([
      "Its rollout is paused. Its scaling is not.",
    ]);
    for (const kind of ["MachineSet", "MachinePool"] as const) {
      const all = { rollingOut: true, rolloutPaused: true, machinesDiffer: true, waitsForResume: true } as const;

      expect(plan(kind, 2, 1, all).then).toEqual(plan(kind, 2, 1).then);
    }
  });

  it("says of an older MachineSet that makes the new Machines what the resume does, in the place of a scaling that is not paused (F13)", () => {
    const NOT_PAUSED = "Its rollout is paused. Its scaling is not.";
    const GROWS = "Its rollouts are paused: the new Machines are of an older MachineSet, and the resume replaces them.";
    const HELD =
      "With its rollouts paused a new Machine is at v1.36.4, and the control plane is at v1.37.0: new ones can wait until the resume";
    const up = (more: Partial<ScaleFacts>) => plan("MachineDeployment", 3, 5, more).then.slice(1);
    const older = { rolloutPaused: true, olderSetGrows: true } as const;

    expect(up(older)).toEqual([GROWS]);
    // With no Machine that is out of date the model does not say that the rollout is paused.
    expect(up({ olderSetGrows: true })).toEqual([GROWS]);
    // In the place of that line: no new Machine is there for the resume to replace.
    expect(up({ ...older, controlPlane: OLDER_VERSION })).toEqual([`${HELD}.`]);
    expect(up({ ...older, controlPlane: OLDER_AND_TEMPLATE })).toEqual([
      `${HELD}, and then until its template and the control plane are at the same version.`,
    ]);
    expect(up({ ...older, controlPlane: "upgrading" })).toEqual([
      "The control plane is upgrading: new Machines can wait until it is done.",
      GROWS,
    ]);
    expect(up({ rolloutPaused: true, controlPlane: BEHIND })).toEqual([
      "It is at v1.36.4 and the control plane at v1.37.0: new Machines can wait until they are the same.",
      NOT_PAUSED,
    ]);
    expect(up({ ...older, paused: true })).toEqual([PAUSED("MachineDeployment")]);
    // Going down no Machine is made, and the number waits for nothing.
    expect(plan("MachineDeployment", 3, 2, { ...older, controlPlane: OLDER_VERSION }).then).toEqual([
      deletedWords("1 Machine is deleted"),
      OLDER,
      NO_LIMIT,
      NOT_PAUSED,
    ]);
  });

  it("says after what is deleted how many Machines it has over its number, while its rollout is paused halfway (F13)", () => {
    const down = (overItsNumber: number) =>
      plan("MachineDeployment", 3, 1, { rolloutPaused: true, overItsNumber }).then;
    const over = (count: string) => `With its rollout paused it has ${count} over its number, which can go too.`;

    expect(down(1)).toEqual([
      deletedWords("2 Machines are deleted, all together"),
      OLDER,
      over("1 Machine"),
      NO_LIMIT,
      "Its rollout is paused. Its scaling is not.",
    ]);
    expect(down(2)).toContain(over("2 Machines"));
    expect(plan("MachineDeployment", 3, 5, { rolloutPaused: true, overItsNumber: 1 }).then).not.toContain(
      over("1 Machine"),
    );
  });

  it("says first that the number may wait for the resume of the rollouts, up and down, under OnDelete alone (F13)", () => {
    // The fixture with its rollouts paused, under the strategy of the case.
    const then = (type: string, to: number) =>
      scalePlanOf(
        offeredIn(...OFFERED_ON_DELETE, {
          change: (object) => withSpec(object, { paused: true, rollout: { strategy: { type } } }),
        }),
        String(to),
      ).then;

    expect(then("OnDelete", 5)).toEqual([WAITS, "3 more Machines are created, all together."]);
    expect(then("OnDelete", 1)).toEqual([WAITS, deletedWords("1 Machine is deleted"), OLDER, NO_LIMIT]);
    expect(then("RollingUpdate", 5)).toEqual([
      "3 more Machines are created, all together.",
      "Its rollout is paused. Its scaling is not.",
    ]);
    // The pause of the whole holds the number too, and is said last, as ever.
    expect(plan("MachineDeployment", 1, 2, { waitsForResume: true, paused: true }).then).toEqual([
      WAITS,
      "1 more Machine is created.",
      PAUSED("MachineDeployment"),
    ]);
  });

  it("says after what is deleted that those of the older MachineSets can go first, while it can have some (F12)", () => {
    for (const some of [{ rollingOut: true }, { rolloutPaused: true }, { machinesDiffer: true }] as const) {
      expect(plan("MachineDeployment", 3, 2, some).then.slice(0, 3)).toEqual([
        deletedWords("1 Machine is deleted"),
        OLDER,
        NO_LIMIT,
      ]);
      expect(plan("MachineDeployment", 2, 3, some).then).not.toContain(OLDER);
    }
    expect(plan("MachineDeployment", 3, 2).then).not.toContain(OLDER);

    // The fixtures with a rollout that is paused, one under OnDelete, and none.
    const then = (name: string) =>
      scalePlanOf(offeredIn("rollout-states", "MachineDeployment", `freelens-capi-rollout-states-${name}`), "0").then;

    expect(then("paused")).toContain(OLDER);
    expect(then("on-delete")).toContain(OLDER);
    expect(then("percentages")).not.toContain(OLDER);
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
      OLDER,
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
  });
});

describe("a number that the topology sets (P3, 'Who owns the number')", () => {
  type Entries = Partial<Record<"machineDeployments" | "machinePools", readonly object[]>>;

  /** The Cluster of a set, with the workers of its topology in the place of its own. */
  const withWorkers = (state: string, workers: Entries, more: Partial<KubeObject["metadata"]> = {}) => {
    const cluster = SETS.get(state)?.ofKind("Cluster")[0] as KubeObject;
    const { topology } = (cluster as unknown as { spec: { topology: object } }).spec;

    return {
      object: withMetadata(withSpec(cluster, { topology: { ...topology, workers } }), { uid: "uid-c", ...more }),
    } as unknown as MachineClusterInput;
  };
  const DEPLOYMENT = SET_BY_TOPOLOGY[0];
  const POOL = SET_BY_TOPOLOGY[1];
  const deployments = (...machineDeployments: object[]) => ({
    cluster: withWorkers("healthy", { machineDeployments }),
  });
  const MD = { name: "md-0", class: "default-worker" };

  it("is written in the Cluster, at the entry that is found by its name, whose name is tested", () => {
    const scaling = offeredIn(...DEPLOYMENT, deployments({ ...MD, name: "md-9", replicas: 9 }, { ...MD, replicas: 3 }));
    const target = {
      group: "cluster.x-k8s.io",
      version: "v1beta2",
      resource: "clusters",
      kind: "Cluster",
      namespace: "freelens-capi-healthy",
      name: "freelens-capi-healthy",
      uid: "uid-c",
    };

    // The object is what shrinks and what the titles name; the Cluster is what is written.
    expect(scaling.object).toMatchObject({ kind: "MachineDeployment", name: DEPLOYMENT[2] });
    expect(scalePlanOf(scaling, "5")).toEqual({
      writes: [
        {
          verb: "patch",
          target,
          guards: [{ path: "/spec/topology/workers/machineDeployments/1/name", value: "md-0" }],
          path: "/spec/topology/workers/machineDeployments/1/replicas",
          label: "spec.topology.workers.machineDeployments[md-0].replicas",
          from: 3,
          to: 5,
        },
      ],
      then: ["2 more Machines are created, all together."],
      others: [SET("MachineDeployment")],
      notUndone: [],
      confirm: "Scale to 5",
      accepted: `Asked for 5 Machines for MachineDeployment ${DEPLOYMENT[2]}. Its details show how far it is.`,
      acceptedLate: `The cluster has the number: 5 Machines are asked for MachineDeployment ${DEPLOYMENT[2]}.`,
    });
  });

  it("is, for a MachinePool, in the list of the pools, whatever the other list has of the same name", () => {
    const cluster = withWorkers("machine-pools", {
      machineDeployments: [{ name: "mp-0", replicas: 7 }],
      machinePools: [
        { name: "mp-1", replicas: 8 },
        { name: "mp-0", replicas: 2 },
      ],
    });

    expect(offeredIn(...POOL, { cluster })).toMatchObject({
      from: 2,
      place: {
        guards: [{ path: "/spec/topology/workers/machinePools/1/name", value: "mp-0" }],
        path: "/spec/topology/workers/machinePools/1/replicas",
        label: "spec.topology.workers.machinePools[mp-0].replicas",
      },
    });
  });

  it("asks for the name of the object that goes to 0, and never for that of the Cluster (P8)", () => {
    const scaling = offeredIn(...DEPLOYMENT, deployments({ ...MD, replicas: 3 }));

    expect(scalePlanOf(scaling, "0").typedName).toBe(DEPLOYMENT[2]);
    expect(scalePlanOf(scaling, "1")).not.toHaveProperty("typedName");
  });

  it("starts from the number of the entry, 0 too, while the object still has another", () => {
    expect(offeredIn(...DEPLOYMENT, deployments({ ...MD, replicas: 0 })).from).toBe(0);
    expect(scalePlanOf(offeredIn(...DEPLOYMENT, deployments({ ...MD, replicas: 4 })), "4").problem).toBe(
      "It is the number of now.",
    );
  });

  it("follows an entry whose index changed while the confirmation was open, under the same label", () => {
    const opened = offeredIn(...DEPLOYMENT, deployments({ ...MD, replicas: 3 }));
    const now = offeredIn(...DEPLOYMENT, deployments({ name: "md-9" }, { name: "md-8" }, { ...MD, replicas: 3 }));
    const [before] = scalePlanOf(opened, "5", opened).writes;
    const plan = scalePlanOf(now, "5", opened);

    expect(plan).not.toHaveProperty("problem");
    expect(plan.writes).toEqual([
      {
        ...before,
        guards: [{ path: "/spec/topology/workers/machineDeployments/2/name", value: "md-0" }],
        path: "/spec/topology/workers/machineDeployments/2/replicas",
      },
    ]);
  });

  it("writes nothing once its entry is gone, or once who sets the number changed, and says which", () => {
    const opened = offeredIn(...DEPLOYMENT, deployments({ ...MD, replicas: 3 }));
    const unset = offeredIn(...DEPLOYMENT, deployments(MD));
    const nothing = { writes: [], then: [], others: [], notUndone: [], confirm: "Scale" };

    expect(scalePlanOf(scalingIn(...DEPLOYMENT, deployments()), "5", opened)).toMatchObject({
      ...nothing,
      problem: NO_ENTRY,
    });
    expect(scalePlanOf(unset, "5", opened)).toMatchObject({
      ...nothing,
      problem: "The topology of the Cluster does not set this number any more.",
    });
    expect(scalePlanOf(opened, "5", unset)).toMatchObject({
      ...nothing,
      problem: "The topology of the Cluster sets this number now.",
    });
    expect(scalePlanOf(unset, "5", unset)).not.toHaveProperty("problem");
  });

  it("goes on from the number that an answer gave as it does once the view has it (G2)", () => {
    const at = (replicas?: number) => offeredIn(...DEPLOYMENT, deployments({ ...MD, replicas }));
    const opened = at(3);

    for (const given of [0, 9]) expect(scalingFrom(opened, given)).toEqual(at(given));
    expect(scalePlanOf(scalingFrom(opened, null), "5", opened)).toEqual(scalePlanOf(at(), "5", opened));
  });

  it("names who wrote the number of that entry last, read on the Cluster, and no manager of the object", () => {
    const wrote = (manager: string, fields: object) => ({ manager, time: DELETED, fieldsV1: { "f:spec": fields } });
    const entry = (name: string) => ({
      "f:topology": { "f:workers": { "f:machineDeployments": { [`k:{"name":"${name}"}`]: { "f:replicas": {} } } } },
    });
    const writersIn = (...managedFields: object[]) =>
      othersOf(
        offeredIn(...DEPLOYMENT, {
          change: (object) =>
            withMetadata(object, { managedFields: [wrote("of-the-object", { "f:replicas": {} })] as never }),
          cluster: withWorkers("healthy", { machineDeployments: [{ ...MD, replicas: 3 }] }, {
            managedFields,
          } as Partial<KubeObject["metadata"]>),
        }),
      );

    expect(writersIn(wrote("a-pipeline", entry("md-0")))).toEqual([
      SET("MachineDeployment"),
      "a-pipeline wrote this number last, and can write it again.",
    ]);
    expect(writersIn(wrote("a-pipeline", entry("md-9")))).toEqual([SET("MachineDeployment")]);
  });

  it("is off when the row found an entry that its Cluster has not, whatever read gave it", () => {
    const setBy = setByOf("MachineDeployment", objectIn(...DEPLOYMENT) as unknown as KubeObjectData, {
      ...(deployments({ ...MD, replicas: 3 }).cluster as { readonly object: never }),
    });

    expect(answerOf(scalingIn(...DEPLOYMENT, { ...deployments(), row: { setBy } }))).toBe(NO_ENTRY);
    expect(answerOf(scalingIn(...DEPLOYMENT, { cluster: "not-found", row: { setBy } }))).toBe(NO_ENTRY);
  });

  describe("the facts of its Cluster, from the status model (F8, F13)", () => {
    const NONE = { paused: false, upgrading: false, deferred: false, failing: false };
    const topologyIn = (state: string, change = (cluster: KubeObject) => cluster) => {
      const set = SETS.get(state) as ObjectSet;
      const [found] = set.ofKind("Cluster");
      const cluster = change(found);
      const [{ metadata }] = set
        .ofKind("MachineDeployment")
        .filter((each) => placeOf(scalingIn(state, "MachineDeployment", each.metadata.name)) === "in the topology");
      const changed = set.with(found, cluster);

      return offeredIn(state, "MachineDeployment", metadata.name, {
        cluster: { object: cluster } as unknown as MachineClusterInput,
        row: { clusterStatus: changed.statusOf(cluster, CAPTURE) },
      }).facts.topology;
    };

    it.each([
      ["healthy", {}],
      ["paused", { paused: true }],
      ["upgrading", { upgrading: true }],
      ["topology-deferred", { upgrading: true, deferred: true }],
      ["topology-failed", { failing: true }],
    ])("are, in %s, %j", (state, facts) => {
      expect(topologyIn(state)).toEqual({ ...NONE, ...facts });
    });

    it("say of a Cluster that it is paused by its field and by its annotation", () => {
      expect(topologyIn("healthy", (cluster) => withSpec(cluster, { paused: true }))?.paused).toBe(true);
      expect(
        topologyIn("healthy", (cluster) =>
          withMetadata(cluster, { annotations: { "cluster.x-k8s.io/paused": "true" } }),
        )?.paused,
      ).toBe(true);
    });

    it("are none in a view that has no status of the Cluster, and not there for a number that no topology sets", () => {
      expect(offeredIn(...DEPLOYMENT).facts.topology).toEqual(NONE);
      expect(offeredIn(...OFFERED.MachineDeployment).facts).not.toHaveProperty("topology");
      expect(offeredIn(...LEFT_UNSET[0]).facts).not.toHaveProperty("topology");
    });
  });

  describe("says what holds it ('What the confirmation says')", () => {
    const NONE = { paused: false, upgrading: false, deferred: false, failing: false };
    const thenWith = (topology: Partial<typeof NONE>, more: Partial<ScaleFacts> = {}) => {
      const scaling = offeredIn(...DEPLOYMENT, deployments({ ...MD, replicas: 3 }));

      return scalePlanOf(
        { ...scaling, facts: { ...scaling.facts, ...more, topology: { ...NONE, ...topology } } },
        "4",
      ).then.slice(1);
    };
    const TOPOLOGY_PAUSED =
      "The topology of the Cluster is paused: the MachineDeployment gets the number when the pause ends.";
    const UPGRADING =
      "The Cluster is upgrading: the topology can hold the number until the turn of this MachineDeployment.";
    const DEFERRED =
      "An upgrade of the Cluster is deferred: a MachineDeployment that waits for it gets the number only when somebody lets it go on.";
    const FAILING =
      "The topology of the Cluster is failing, so the number may wait: see its condition TopologyReconciled.";
    const OBJECT_PAUSED =
      "The MachineDeployment is paused, by itself or with its Cluster: the number is written, and nothing moves until the pause ends.";
    const ROLLOUT = "A rollout is on, and goes on with the new number.";

    it("each while its case holds, and nothing while none does", () => {
      expect(thenWith({})).toEqual([]);
      expect(thenWith({ paused: true })).toEqual([TOPOLOGY_PAUSED]);
      expect(thenWith({ upgrading: true })).toEqual([UPGRADING]);
      expect(thenWith({ upgrading: true, deferred: true })).toEqual([DEFERRED]);
      expect(thenWith({ failing: true })).toEqual([FAILING]);
    });

    it("the pause of the object in the place of that of the topology, since spec.paused of the Cluster is both", () => {
      expect(thenWith({ paused: true }, { paused: true })).toEqual([OBJECT_PAUSED]);
    });

    it("in the order of the table when all hold", () => {
      expect(thenWith({ paused: true, upgrading: true, deferred: true, failing: true }, { rollingOut: true })).toEqual([
        TOPOLOGY_PAUSED,
        ROLLOUT,
        DEFERRED,
        FAILING,
      ]);
    });
  });
});

describe("a control plane (P1 to P8, F16)", () => {
  interface ControlPlaneOptions {
    readonly change?: (object: KubeObject) => KubeObject;
    readonly source?: SourceOptions;
    readonly known?: Partial<ScaledControlPlane>;
  }

  /** The scaling of the one control plane of a set, by the row of its page, as its details compute it. */
  function controlPlaneIn(
    state: string,
    { change = (each) => each, source, known }: ControlPlaneOptions = {},
  ): Scaling {
    const objects = hostObjects(fixtureSet(state).map(change));
    const index = sourceOf(objects, source).index();
    const memo = new StatusMemo();
    const [listed] = listedControlPlanesOf(index);

    if (listed === undefined) throw new Error(`No control plane in ${state}`);

    const row = controlPlaneRowOf(index, listed, CAPTURE, memo);

    return controlPlaneScalingOf(row, {
      setBy: controlPlaneSetBy(row),
      unit: controlPlaneNodeUnit(row),
      clusterStatus:
        row.cluster.state === "named"
          ? clusterStatusesOf({ index, now: CAPTURE, memo }, { object: row.cluster.object }).cluster
          : undefined,
      resolution: index.objects.controlPlanes.get(listed.id)?.resolution,
      gone: false,
      ...known,
    });
  }

  function offeredControlPlane(state: string, options: ControlPlaneOptions = {}): OfferedScaling {
    const scaling = controlPlaneIn(state, options);

    if (scaling.state !== "offered") throw new Error(`${state} is ${JSON.stringify(scaling)}`);
    return scaling;
  }

  const ofKind = (kind: string, change: (object: KubeObject) => KubeObject) => (object: KubeObject) =>
    object.kind === kind ? change(object) : object;
  const ofKubeadm = (change: (object: KubeObject) => KubeObject) => ofKind("KubeadmControlPlane", change);
  const ofCluster = (change: (object: KubeObject) => KubeObject) => ofKind("Cluster", change);
  const topologyOf = (cluster: KubeObject) => (cluster as unknown as { spec: { topology: object } }).spec.topology;
  /** The number that the topology of the Cluster asks of its control plane. */
  const asking = (replicas: unknown) =>
    ofCluster((cluster) => withSpec(cluster, { topology: { ...topologyOf(cluster), controlPlane: { replicas } } }));

  it("answers on every set that has one", () => {
    const answers = Object.fromEntries(
      STATES.filter((state) =>
        fixtureSet(state).some(({ kind }) => kind === "KubeadmControlPlane" || kind === "KamajiControlPlane"),
      ).map((state) => {
        const scaling = controlPlaneIn(state);

        return [state, scaling.state === "offered" ? `${placeOf(scaling)}, ${scaling.from}` : placeOf(scaling)];
      }),
    );

    // The sets whose Cluster has a topology write its number, which all of them set; the others write the object.
    expect(answers).toEqual({
      "bootstrap-content": "offered, 1",
      "control-plane-external-etcd": "in the topology, 1",
      "control-plane-remediating": "in the topology, 3",
      "control-plane-single": "in the topology, 1",
      deleting: "Its Cluster is being deleted.",
      "health-check-states": "offered, 1",
      healthy: "in the topology, 1",
      "ip-addresses": "offered, 1",
      "kamaji-deleting": "The KamajiControlPlane is being deleted.",
      "kamaji-healthy": "offered, 1",
      "kamaji-not-ready": "offered, 1",
      "kamaji-paused": "offered, 1",
      "kamaji-provisioning": "offered, 1",
      "kamaji-scaling": "offered, 3",
      "kamaji-sleeping": "offered, 0",
      "kamaji-upgrading": "offered, 1",
      "kamaji-version-refused": "offered, 1",
      "machine-pool-states": "in the topology, 1",
      "machine-pool-without-machines": "in the topology, 1",
      "machine-pools": "in the topology, 1",
      "machine-states": "in the topology, 3",
      "machine-without-node": "in the topology, 1",
      "no-status": "offered, 1",
      paused: "in the topology, 1",
      provisioning: "in the topology, 1",
      remediation: "in the topology, 1",
      "rolling-out": "in the topology, 1",
      "rollout-states": "offered, 1",
      "scaling-down": "in the topology, 1",
      "scaling-up": "in the topology, 3",
      "scaling-up-held": "in the topology, 1",
      "topology-deferred": "in the topology, 1",
      "topology-failed": "in the topology, 1",
      "topology-hook-blocked": "in the topology, 1",
      "topology-pending": "in the topology, 1",
      "topology-shared-class": "in the topology, 1",
      "topology-states": "in the topology, 1",
      upgrading: "in the topology, 1",
      "without-topology": "offered, 1",
    });
  });

  it("is written itself, by the definition of its kind, when no topology sets its number", () => {
    const uid = (object: KubeObject) => withMetadata(object, { uid: "uid-cp" });

    expect(offeredControlPlane("without-topology", { change: ofKubeadm(uid) })).toMatchObject({
      object: {
        kind: "KubeadmControlPlane",
        name: "freelens-capi-without-topology-control-plane",
        cluster: "freelens-capi-without-topology",
      },
      target: {
        group: "controlplane.cluster.x-k8s.io",
        version: "v1beta2",
        resource: "kubeadmcontrolplanes",
        kind: "KubeadmControlPlane",
        namespace: "freelens-capi-without-topology",
        name: "freelens-capi-without-topology-control-plane",
        uid: "uid-cp",
      },
      controlPlane: "kubeadm",
    });

    const other = offeredControlPlane("kamaji-healthy", { change: ofKind("KamajiControlPlane", uid) });

    expect(other).toMatchObject({
      target: {
        group: "controlplane.cluster.x-k8s.io",
        version: "v1alpha2",
        resource: "kamajicontrolplanes",
        kind: "KamajiControlPlane",
        name: "freelens-capi-kamaji-healthy",
        uid: "uid-cp",
      },
      controlPlane: "other",
    });
    for (const member of ["place", "check"]) expect(other).not.toHaveProperty(member);
    expect(scalePlanOf(other, "5").writes).toMatchObject([
      { guards: [], path: "/spec/replicas", label: "spec.replicas", from: 1, to: 5 },
    ]);
  });

  it("is written in the topology that sets its number, with the dry run on itself at its own number (G10, P6)", () => {
    const uids = (object: KubeObject) => withMetadata(object, { uid: `uid-${object.kind}` });
    const scaling = offeredControlPlane("healthy", { change: (object) => uids(asking(5)(object)) });
    const name = "freelens-capi-healthy-d2lgq";
    const plan = scalePlanOf(scaling, "7");
    const own = { guards: [], path: "/spec/replicas", label: "spec.replicas" };

    expect(scaling.object).toMatchObject({ kind: "KubeadmControlPlane", name });
    expect(plan.writes).toEqual([
      {
        verb: "patch",
        target: expect.objectContaining({ resource: "clusters", kind: "Cluster", uid: "uid-Cluster" }),
        guards: [],
        path: "/spec/topology/controlPlane/replicas",
        label: "spec.topology.controlPlane.replicas",
        from: 5,
        to: 7,
      },
    ]);
    expect(plan.check).toEqual({
      verb: "patch",
      target: expect.objectContaining({ resource: "kubeadmcontrolplanes", name, uid: "uid-KubeadmControlPlane" }),
      ...own,
      from: 1,
      to: 7,
    });
    expect(plan.others).toEqual([SET("KubeadmControlPlane")]);
    // Nothing goes for a number that the form refuses, nor for a control plane that the write itself meets.
    for (const typed of ["", "5", "0"]) expect(scalePlanOf(scaling, typed), typed).not.toHaveProperty("check");
    expect(scalePlanOf(offeredControlPlane("without-topology"), "3")).not.toHaveProperty("check");
  });

  it("has a button by its number or by its scale, and none with neither, or with no plural (P1, F16)", () => {
    const resolved = RESOLVED.kamajiControlPlanes as Extract<ResolvedReference, { readonly state: "resolved" }>;
    const without = ofKind("KamajiControlPlane", (object) => withSpec(object, { replicas: undefined }));
    const scales = { ...resolved, scalesReplicas: true } as const;
    const pending = { state: "pending", reference: resolved.reference } as const;

    expect(controlPlaneIn("kamaji-healthy", { change: without }).state).toBe("none");
    expect(controlPlaneIn("kamaji-healthy", { change: without, known: { resolution: scales } })).toMatchObject({
      state: "offered",
      from: null,
    });
    for (const resolution of [undefined, pending]) {
      expect(controlPlaneIn("kamaji-healthy", { known: { resolution } }).state).toBe("none");
      // The plural of a kubeadm one needs no definition.
      expect(offeredControlPlane("without-topology", { known: { resolution } }).target.resource).toBe(
        "kubeadmcontrolplanes",
      );
    }
    // The version is the one that its kind was resolved to, which is not always that of the object.
    const apiVersion = "controlplane.cluster.x-k8s.io/v1beta9";

    expect(
      offeredControlPlane("kamaji-healthy", { known: { resolution: { ...resolved, apiVersion } } }).target,
    ).toMatchObject({ group: "controlplane.cluster.x-k8s.io", version: "v1beta9", resource: resolved.plural });
    // One with no button gains none by being gone.
    expect(controlPlaneIn("kamaji-healthy", { change: without, known: { gone: true } }).state).toBe("none");
  });

  it("has no button for one of another provider that no Cluster names, which can be no control plane (SPEC-0003, P15)", () => {
    const objects = hostObjects(fixtureSet("kamaji-healthy"));
    const index = sourceOf(objects).index();
    const row = controlPlaneRowOf(index, listedControlPlanesOf(index)[0], CAPTURE, new StatusMemo());
    const known = {
      setBy: controlPlaneSetBy(row),
      unit: "replicas",
      clusterStatus: undefined,
      resolution: RESOLVED.kamajiControlPlanes,
      gone: false,
    } as const;

    const named = controlPlaneScalingOf(row, known);
    const unnamed = controlPlaneScalingOf({ ...row, cluster: { state: "unnamed", label: undefined } }, known);

    expect([named.state, unnamed.state]).toEqual(["offered", "none"]);
    // A confirmation that was open says that the Cluster went: the number of the object is still there.
    const plan = scalePlanOf(unnamed, "3", named);

    expect(plan).toMatchObject({ gone: "The Cluster is not there any more.", writes: [] });
    expect(plan.problem).toBeUndefined();
  });

  it("says in an open confirmation that the Cluster is gone, once none names a KubeadmControlPlane of a topology", () => {
    const opened = offeredControlPlane("healthy");
    const orphan = controlPlaneIn("healthy", {
      change: ofCluster((cluster) => withMetadata(cluster, { namespace: "another" })),
    });

    expect(answerOf(orphan)).toBe(NOT_READ);
    expect(scalePlanOf(orphan, "3", opened)).toMatchObject({ gone: "The Cluster is not there any more.", writes: [] });
  });

  it("is off with its reason, the first that holds (P4)", () => {
    const answer = (options: ControlPlaneOptions) => answerOf(controlPlaneIn("healthy", options));

    expect(answer({ known: { gone: true } })).toBe("The KubeadmControlPlane is not there any more.");
    expect(answer({ source: { pending: ["clusters"] } })).toBe("Its Cluster is still loading.");
    expect(answer({ source: { failures: { clusters: [{ refused: true, message: "clusters is forbidden" }] } } })).toBe(
      NOT_READ,
    );
    expect(answer({ change: ofCluster((cluster) => withSpec(cluster, { topology: undefined })) })).toBe(NO_ENTRY);
    expect(answer({ change: ofKubeadm(deleted) })).toBe("The KubeadmControlPlane is being deleted.");
    expect(answer({ change: ofCluster(deleted) })).toBe("Its Cluster is being deleted.");
  });

  it("says who else writes the number: the topology that leaves it unset, and the last manager where it is written", () => {
    const wrote = (manager: string, fields: object) =>
      [{ manager, time: DELETED, fieldsV1: { "f:spec": fields } }] as never;
    const change = (object: KubeObject) =>
      object.kind === "Cluster"
        ? withMetadata(object, {
            managedFields: wrote("a-pipeline", { "f:topology": { "f:controlPlane": { "f:replicas": {} } } }),
          })
        : ofKubeadm((each) => withMetadata(each, { managedFields: wrote("a-tool", { "f:replicas": {} }) }))(object);

    expect(othersOf(offeredControlPlane("healthy", { change }))).toEqual([
      SET("KubeadmControlPlane"),
      "a-pipeline wrote this number last, and can write it again.",
    ]);
    expect(othersOf(offeredControlPlane("healthy", { change: (object) => change(asking(undefined)(object)) }))).toEqual(
      [UNSET, "a-tool wrote this number last, and can write it again."],
    );
  });

  it("has the facts that the model gives, the health and the drain of a kubeadm one alone (P7)", () => {
    const drained = (object: KubeObject) =>
      withSpec(object, { machineTemplate: { spec: { deletion: { nodeDrainTimeoutSeconds: 600 } } } });

    expect(offeredControlPlane("without-topology").facts).toEqual({
      unit: "Machines",
      paused: false,
      rollingOut: false,
      rolloutPaused: false,
      controlPlane: undefined,
      nodeDrainSeconds: undefined,
      deletionOrder: "Random",
      bounds: undefined,
      writers: [],
    });
    expect(offeredControlPlane("without-topology", { change: ofKubeadm(drained) }).facts.nodeDrainSeconds).toBe(600);
    expect(offeredControlPlane("scaling-up").facts.health).toBe("degraded");
    expect(offeredControlPlane("machine-states").facts.rollingOut).toBe(true);
    // Paused by its Cluster, whose field it is or whose annotation, which stops the topology alone.
    expect(offeredControlPlane("kamaji-paused").facts.paused).toBe(true);
    expect(
      offeredControlPlane("healthy", { change: ofCluster((cluster) => withSpec(cluster, { paused: true })) }).facts,
    ).toMatchObject({ paused: true, topology: { paused: true } });
    expect(
      offeredControlPlane("healthy", {
        change: ofCluster((cluster) => withMetadata(cluster, { annotations: { "cluster.x-k8s.io/paused": "true" } })),
      }).facts,
    ).toMatchObject({ paused: false, topology: { paused: true } });
    // The provider of another one decides both: its health is not Healthy.
    for (const change of [ofKind("KamajiControlPlane", drained)]) {
      const { facts } = offeredControlPlane("kamaji-scaling", { change });

      expect(facts).not.toHaveProperty("health");
      expect(facts.nodeDrainSeconds).toBeUndefined();
    }
  });

  describe("the plan of its scaling", () => {
    const kubeadm = (from: number | null, more: Partial<ScaleFacts> = {}): OfferedScaling => {
      const scaling = offeredControlPlane("without-topology");

      return { ...scaling, from, facts: { ...scaling.facts, ...more } };
    };
    const other = (from: number | null, more: Partial<ScaleFacts> = {}): OfferedScaling => {
      const scaling = offeredControlPlane("kamaji-healthy");

      return { ...scaling, from, facts: { ...scaling.facts, ...more } };
    };
    const NO_LIMIT = "The Node of each is drained first, with no limit of time.";
    const HEALTHY_FIRST =
      "while the others are healthy: first one marked to go first, else the oldest of the failure domain that has most.";
    const ONE_LEFT = "Then one is left, and the control plane does not survive its loss.";
    const TWO_ON_THE_WAY = `On the way it has 2 members, and with an etcd of its own the loss of either stops the control plane. ${ONE_LEFT}`;

    it("refuses 0 of a kubeadm one, and says of an even number that it can be refused, and takes it (P5, F2)", () => {
      const EVEN = "An even number is refused, unless this control plane uses an external etcd.";

      expect(scalePlanOf(kubeadm(3), "0")).toMatchObject({
        problem: "A kubeadm control plane has at least one Machine.",
        then: [],
        confirm: "Scale",
      });
      for (const typed of ["2", "4"]) {
        expect(scalePlanOf(kubeadm(3), typed)).toMatchObject({ hint: EVEN, confirm: `Scale to ${typed}` });
        expect(scalePlanOf(kubeadm(3), typed)).not.toHaveProperty("problem");
      }
      // Neither beside a problem, nor of an odd number, nor of another control plane, which takes 0 too.
      for (const [scaling, typed] of [
        [kubeadm(3), "0"],
        [kubeadm(2), "2"],
        [kubeadm(3), "5"],
        [other(3), "2"],
        [other(3), "0"],
      ] as const) {
        expect(scalePlanOf(scaling, typed)).not.toHaveProperty("hint");
      }
      expect(scalePlanOf(other(3), "0")).not.toHaveProperty("problem");
    });

    it("says how a kubeadm one adds and deletes its members, one at a time", () => {
      expect(scalePlanOf(kubeadm(1), "3").then).toEqual([
        "2 more Machines are created, one at a time, each once the others are healthy.",
      ]);
      expect(scalePlanOf(kubeadm(3), "4").then).toEqual(["1 more Machine is created, once the others are healthy."]);
      expect(scalePlanOf(kubeadm(5), "3").then).toEqual([
        `2 members of the control plane are deleted, one at a time, ${HEALTHY_FIRST}`,
        NO_LIMIT,
      ]);
      expect(scalePlanOf(kubeadm(5, { nodeDrainSeconds: 600 }), "4").then).toEqual([
        `1 member of the control plane is deleted, ${HEALTHY_FIRST}`,
        "The Node of each is drained first, for 10 minutes at most.",
      ]);
    });

    it("says what is at stake of a kubeadm one that goes to 1, which passes through 2 only from more", () => {
      expect(scalePlanOf(kubeadm(3), "1").then.slice(1)).toEqual([TWO_ON_THE_WAY, NO_LIMIT]);
      expect(scalePlanOf(kubeadm(2), "1").then.slice(1)).toEqual([ONE_LEFT, NO_LIMIT]);
      expect(scalePlanOf(kubeadm(null), "1").then).toHaveLength(1);
    });

    it("leaves the way of another one to its provider, with no drain, and says what 0 leaves", () => {
      const NONE_LEFT =
        "No member of the control plane is left: the workload cluster cannot be managed until the number goes up again.";

      expect(scalePlanOf(other(1), "5").then).toEqual(["Its provider brings it to 5 replicas, in its own way."]);
      expect(scalePlanOf(other(3), "1").then).toEqual([
        "2 members of the control plane go away.",
        "Its provider brings it to 1 replica, in its own way.",
      ]);
      expect(scalePlanOf(other(1), "0").then).toEqual([
        "1 member of the control plane goes away.",
        "Its provider brings it to 0 replicas, in its own way.",
        NONE_LEFT,
      ]);
      // It had none before.
      expect(scalePlanOf(other(null), "0").then).toEqual(["Its provider brings it to 0 replicas, in its own way."]);
    });

    it("says last what holds a kubeadm one: its pause or its rollout, its topology, then its health", () => {
      const topology = { paused: false, upgrading: true, deferred: false, failing: false };
      const holds = { rollingOut: true, health: "degraded", topology };
      const UPGRADING =
        "The Cluster is upgrading: the topology can hold the number until the turn of this KubeadmControlPlane.";
      const DEGRADED = "The control plane is degraded: a step starts only when its Machines are healthy.";

      expect(scalePlanOf(kubeadm(1, holds), "3").then.slice(1)).toEqual([
        "A rollout is on, and goes on with the new number.",
        UPGRADING,
        DEGRADED,
      ]);
      expect(scalePlanOf(kubeadm(1, { ...holds, paused: true }), "3").then.slice(1)).toEqual([
        "The KubeadmControlPlane is paused, by itself or with its Cluster: the number is written, and nothing moves until the pause ends.",
        UPGRADING,
        DEGRADED,
      ]);
      // How another one rolls out is its own.
      expect(scalePlanOf(other(1, { rollingOut: true }), "3").then).toHaveLength(1);
    });

    it("says that a kubeadm one that grows waits for its upgrade, and nothing else of what holds the workers (F11)", () => {
      const waiting = offeredControlPlane("topology-hook-blocked");
      const more = "2 more Machines are created, one at a time, each once the others are healthy.";

      expect(waiting.facts.controlPlane).toEqual(UPGRADE);
      expect(scalePlanOf(waiting, "3").then.slice(0, 2)).toEqual([
        more,
        "It waits for its upgrade to v1.37.0: no new Machine is made until that begins.",
      ]);
      expect(scalePlanOf(kubeadm(3, waiting.facts), "1").then).toEqual(
        scalePlanOf(kubeadm(3, { ...waiting.facts, controlPlane: undefined }), "1").then,
      );
      expect(offeredControlPlane("upgrading").facts.controlPlane).toBeUndefined();
      // Another one makes its own in its own way.
      const topology = ofCluster((cluster) => withSpec(cluster, { topology: { version: "v1.37.0" } }));

      expect(offeredControlPlane("kamaji-healthy", { change: topology }).facts.controlPlane).toBeUndefined();
    });

    it("asks for its name whenever it goes to fewer, and not when it grows (P8)", () => {
      for (const scaling of [kubeadm(5), other(5)]) {
        expect(scalePlanOf(scaling, "3").typedName).toBe(scaling.object.name);
        expect(scalePlanOf(scaling, "7")).not.toHaveProperty("typedName");
      }

      // In a topology too, where the Cluster is what is written.
      const inTopology = offeredControlPlane("scaling-up");

      expect([inTopology.target.kind, scalePlanOf(inTopology, "1").typedName]).toEqual([
        "Cluster",
        "freelens-capi-scaling-up-dzqt7",
      ]);
    });

    it("writes nothing once it lost its number, and says so", () => {
      const change = ofKind("KamajiControlPlane", (object) => withSpec(object, { replicas: undefined }));

      expect(scalePlanOf(controlPlaneIn("kamaji-healthy", { change }), "5", other(1))).toMatchObject({
        problem: "The KamajiControlPlane has no number of replicas any more.",
        writes: [],
        confirm: "Scale",
      });
    });
  });
});

it("goes on from the number that an answer gave as it does once the view has it, and no other (G2)", () => {
  const at = (replicas: number | undefined) =>
    offeredIn(...OFFERED.MachineDeployment, { change: (object) => withSpec(object, { replicas }) });
  const gone = goneScaling(at(3));

  for (const given of [0, 9]) expect(scalingFrom(at(3), given)).toEqual(at(given));
  expect(scalingFrom(at(3), null)).toEqual(at(undefined));
  expect(scalingFrom(at(3), undefined)).toEqual(at(3));
  expect(scalingFrom(gone, 9)).toBe(gone);
});

it("turns the button of an object that is gone off, and gives none to one that has none", () => {
  const { object } = offeredIn(...OFFERED.MachinePool);

  expect(goneScaling(offeredIn(...OFFERED.MachinePool))).toEqual({
    state: "off",
    object,
    why: "The MachinePool is not there any more.",
    gone: true,
  });
  expect(goneScaling({ state: "none", object })).toEqual({ state: "none", object });
});

it("says the number of now beside the field (P5)", () => {
  expect([3, 0, null].map(numberOfNow)).toEqual(["3 now", "0 now", "not set now"]);
});

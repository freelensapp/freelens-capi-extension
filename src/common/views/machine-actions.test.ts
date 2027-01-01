import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { at, withCondition, withMetadata, withoutCondition, withSpec, withStatus } from "../../../test/status-objects";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import { StatusMemo } from "./context";
import {
  actionsWithout,
  deletionHoldsOf,
  deletionPlanOf,
  deletionThenOf,
  machineActionsOf,
  machineIn,
} from "./machine-actions";
import { fieldsOf } from "./objects";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { ContextIndex } from "./context";
import type { MachineActions, MachineFacts } from "./machine-actions";

// What Delete offers and says on a Machine (SPEC-0021, U3: P3, P4, P6; "When an action is off", "What the confirmations
// say"), from the Machines of the fixtures of SPEC-0002, each case with what it changes in them. The words are written
// here as the spec has them.

const PLANE = "freelens-capi-control-plane-remediating-r8m2q";
const REMEDIATING = "control-plane-remediating";
const WORKER = "freelens-capi-without-topology-md-0-rpwxk-hghvs";
const ON_DELETE = "freelens-capi-rollout-states-on-delete-wrd8d-44cgs";
const REFUSED = { refused: true, message: "it is forbidden" };
const DRAIN_NO_LIMIT = "Moving the Pods has no limit of time: one that may not be moved holds it.";
const DRAINED = "Its Pods are moved to other Nodes. Then its Node and its machine go away.";
const NEW_FROM_SET = "Once it is gone, its MachineSet makes a new one.";
const NEW_FROM_OLDER_SET = "Once it is gone, its MachineSet makes a new one, unless the rollout goes on first.";
const NEW_FROM_DEPLOYMENT = "Once it is gone, a new one is made from the new template of its MachineDeployment.";
// The one Machine left of an older MachineSet, at v1.35.2 while the current one and the control plane are at v1.36.4.
const OF_OLDER_SET = "freelens-capi-topology-states-md-0-rz8kw-5xcjq-nh64b";
const CURRENT_SET = "freelens-capi-topology-states-md-0-rz8kw-tv2md";
const OTHERS_GOING =
  "Other Machines of its MachineSet are being deleted already: the new one can wait until they are gone too.";
const onceHealthy = (names: string) =>
  `Its control plane makes a new one only once its other Machines are healthy. Not healthy, or not known: ${names}.`;
const ETCD_REFUSED = `The deletion would stop halfway, with its Pods already moved: etcd, the database of the control plane, would have 1 healthy of 2 members, and needs 2. Not healthy: ${PLANE}-v5j8k.`;

type Change = (object: KubeObject) => KubeObject;

interface Setup extends SourceOptions {
  readonly changes?: readonly Change[];
  readonly without?: (object: KubeObject) => boolean;
}

// A duration as the case reads it back: the milliseconds that it was given.
const duration = (milliseconds: number) => `<${milliseconds}>`;

function indexOf(state: string, { changes = [], without, ...options }: Setup = {}): ContextIndex {
  const objects = fixtureSet(state)
    .filter((object) => !without?.(object))
    // A uid that the case knows, which the fixtures leave out.
    .map((object) => withMetadata(object, { uid: `${object.kind}/${object.metadata.name}` }))
    .map((object) => changes.reduce((changed, change) => change(changed), object));

  return sourceOf(hostObjects(objects), options).index();
}

function actionsIn(state: string, name: string, setup: Setup = {}): MachineActions {
  const index = indexOf(state, setup);
  const found = machineIn(index, index.objects.machines.items[0].metadata.namespace ?? "", name);

  if (found.state !== "found") throw new Error(`${name} is ${found.state} in ${state}`);
  return machineActionsOf(index, found.machine, CAPTURE, new StatusMemo());
}

const planIn = (state: string, name: string, setup: Setup = {}) => {
  const actions = actionsIn(state, name, setup);

  return deletionPlanOf(actions, actions.target, duration);
};
const thenIn = (state: string, name: string, setup: Setup = {}) => deletionThenOf(actionsIn(state, name, setup).facts);
const holdsIn = (state: string, name: string, setup: Setup = {}) =>
  deletionHoldsOf(actionsIn(state, name, setup).facts, duration);
const whyIn = (state: string, name: string, setup: Setup = {}) => {
  const { deletion } = actionsIn(state, name, setup);

  return deletion.state === "off" ? deletion.why : deletion.state;
};

const on =
  (kind: string, change: Change, name?: string): Change =>
  (object) =>
    object.kind === kind && (name === undefined || object.metadata.name === name) ? change(object) : object;
const going: Change = (object) => withMetadata(object, { deletionTimestamp: at(-60) });
const annotated =
  (...keys: readonly string[]): Change =>
  (object) =>
    withMetadata(object, {
      annotations: { ...object.metadata.annotations, ...Object.fromEntries(keys.map((key) => [key, "true"])) },
    });
const pausedAlone: Change = (object) =>
  withCondition(annotated("cluster.x-k8s.io/paused")(object), "Paused", { status: "True", reason: "Paused" });
const controlledBy =
  (apiVersion: string, kind: string): Change =>
  (object) =>
    withMetadata(object, { ownerReferences: [{ apiVersion, kind, name: "owner", controller: true }] });
const member = (suffix: string, type: string, status: string): Change =>
  on("Machine", (machine) => withCondition(machine, type, { status }), `${PLANE}-${suffix}`);
const replicas =
  (count: number | undefined): Change =>
  (object) =>
    withSpec(object, { replicas: count });
const versioned = (name: string, version: string): Change =>
  on(
    "MachineSet",
    (set) => {
      const template = fieldsOf(set.spec?.template);

      return withSpec(set, { template: { ...template, spec: { ...fieldsOf(template?.spec), version } } });
    },
    name,
  );
// Its MachineDeployment wants 1 Machine, which its current MachineSet asks for already: with 2 it is halfway.
const halfway = on("MachineDeployment", replicas(2), "freelens-capi-topology-states-md-0-rz8kw");
const rollingOut =
  (status: "True" | "False"): Change =>
  (plane) =>
    withCondition(plane, "RollingOut", { status, reason: status === "True" ? "RollingOut" : "NotRollingOut" });

describe("the Machine of a drawer", () => {
  const NAMESPACE = "freelens-capi-without-topology";
  const found = (setup: Setup = {}, name = WORKER, namespace = NAMESPACE) =>
    machineIn(indexOf("without-topology", setup), namespace, name).state;

  it("is found, or gone from a namespace that was read", () => {
    expect(found()).toBe("found");
    expect(found({}, "another")).toBe("gone");
    expect(found({ without: ({ metadata }) => metadata.name === WORKER })).toBe("gone");
  });

  it("is not read while its namespace loads, or is outside of the filter", () => {
    expect(found({ pending: ["machines"] })).toBe("not-read");
    expect(found({}, WORKER, "elsewhere")).toBe("not-read");
  });

  it("is found as it was last read after a refresh that failed, and not read when the store has none", () => {
    expect(found({ refreshes: { machines: REFUSED } })).toBe("found");
    expect(found({ refreshes: { machines: REFUSED } }, "another")).toBe("not-read");
  });
});

describe("whole plans", () => {
  it("of a worker of a MachineSet", () => {
    const target = {
      group: "cluster.x-k8s.io",
      version: "v1beta2",
      resource: "machines",
      kind: "Machine",
      namespace: "freelens-capi-without-topology",
      name: WORKER,
      uid: `Machine/${WORKER}`,
    };
    const actions = actionsIn("without-topology", WORKER);

    expect(actions.object).toEqual({
      kind: "Machine",
      namespace: "freelens-capi-without-topology",
      name: WORKER,
      cluster: "freelens-capi-without-topology",
      uid: `Machine/${WORKER}`,
    });
    expect(actions.target).toEqual(target);
    expect(deletionPlanOf(actions, actions.target, duration)).toEqual({
      writes: [{ verb: "delete", target }],
      then: [DRAINED, NEW_FROM_SET],
      othersTitle: "What can hold it",
      others: [DRAIN_NO_LIMIT],
      notUndone: ["A deletion cannot be stopped once it has begun."],
      typedName: WORKER,
      confirm: "Delete",
      accepted: `Asked to delete Machine ${WORKER}. Its details show how far it is.`,
      acceptedLate: `Machine ${WORKER} is being deleted, or is gone already.`,
    });
  });

  it.each([
    [
      "machine-pools",
      "worker-bpnyd0",
      [DRAINED, "Its infrastructure provider decides whether a new one is made. The MachinePool still asks for 1."],
    ],
    [
      "health-check-states",
      "freelens-capi-health-check-states-alone",
      [DRAINED, "No new one is made: nothing owns this Machine."],
    ],
    ["kamaji-healthy", "freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss", [DRAINED, NEW_FROM_SET]],
    [
      REMEDIATING,
      `${PLANE}-v5j8k`,
      [
        DRAINED,
        "Its etcd member is removed.",
        "Once it is gone, its control plane makes a new one. Until then it has one member less.",
      ],
    ],
  ])("of %s, %s", (state, name, then) => {
    const plan = planIn(state, name);

    expect(plan).toMatchObject({ then, others: [DRAIN_NO_LIMIT], typedName: name });
    expect(plan.problem).toBeUndefined();
    expect(plan.gone).toBeUndefined();
  });

  // Read once, before the cases, since every set is read.
  const everyMachine = STATES.flatMap((state) => {
    const index = indexOf(state);

    return index.objects.machines.items.map((machine) => machineActionsOf(index, machine, CAPTURE, new StatusMemo()));
  });

  it("has one DELETE and no more on every Machine of the fixtures, offered or not", () => {
    const offered = everyMachine.filter(({ deletion }) => deletion.state === "offered");

    expect([everyMachine.length, offered.length]).toEqual([103, 74]);
    for (const actions of everyMachine) {
      const plan = deletionPlanOf(actions, actions.target, duration);

      expect(plan.writes).toEqual([{ verb: "delete", target: actions.target }]);
      expect(plan.problem === undefined).toBe(actions.deletion.state === "offered");
      expect(plan.then.length > 0).toBe(actions.deletion.state === "offered");
    }
  });
});

describe("when Delete is off (P4)", () => {
  it("is off on a Machine that is being deleted, before all else", () => {
    const deleting = [on("Machine", going)];

    expect(whyIn("without-topology", WORKER, { changes: deleting })).toBe("It is already being deleted.");
    // The last member of a control plane, whose inputs load.
    expect(
      whyIn("healthy", "freelens-capi-healthy-d2lgq-zqlcx", { changes: deleting, pending: ["kubeadmControlPlanes"] }),
    ).toBe("It is already being deleted.");
    expect(planIn("without-topology", WORKER, { changes: deleting })).toMatchObject({
      problem: "It is already being deleted.",
      deleting: true,
      then: [],
      others: [],
      notUndone: [],
    });
  });

  it("waits for what a member rests on, and says what is not known", () => {
    expect(whyIn(REMEDIATING, `${PLANE}-v5j8k`, { pending: ["kubeadmControlPlanes"] })).toBe(
      "Still loading what this rests on.",
    );
    expect(whyIn(REMEDIATING, `${PLANE}-v5j8k`, { refreshes: { machines: REFUSED } })).toBe(
      "What would be left of its control plane is not known: it was not read.",
    );
    expect(
      whyIn(REMEDIATING, `${PLANE}-v5j8k`, {
        changes: [on("Cluster", (cluster) => withoutCondition(cluster, "ControlPlaneInitialized"))],
      }),
    ).toBe("What would be left of its control plane is not known: its Cluster does not say whether it ever started.");
  });

  it("is off on the last member", () => {
    expect(whyIn("control-plane-single", "freelens-capi-control-plane-single-k4n7w-p9r2t")).toBe(
      "It is the last control plane Machine: the workload cluster would be lost with it. To remove the cluster, delete the Cluster.",
    );
  });

  it("is off while another member goes, by its name", () => {
    expect(whyIn(REMEDIATING, `${PLANE}-c4w7d`, { changes: [on("Machine", going, `${PLANE}-v5j8k`)] })).toBe(
      `${PLANE}-v5j8k, of the same control plane, is being deleted. Wait until it is replaced: one at a time.`,
    );
  });

  it("is off where the deletion would stop halfway: etcd, or the Pods", () => {
    expect(whyIn(REMEDIATING, `${PLANE}-c4w7d`)).toBe(ETCD_REFUSED);
    expect(
      whyIn(REMEDIATING, `${PLANE}-v5j8k`, {
        changes: [member("c4w7d", "SchedulerPodHealthy", "False"), member("f2n9s", "EtcdPodHealthy", "False")],
      }),
    ).toBe(
      `The deletion would stop halfway, with its Pods already moved: no other Machine of the control plane is healthy: ${PLANE}-c4w7d and ${PLANE}-f2n9s.`,
    );
  });

  it("says the number of the members that would stay, with one member too", () => {
    const lost = [member("c4w7d", "EtcdMemberHealthy", "False")];
    const without = ({ kind, metadata }: KubeObject) => kind === "Machine" && metadata.name === `${PLANE}-f2n9s`;

    expect(whyIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: lost, without })).toBe(
      `The deletion would stop halfway, with its Pods already moved: etcd, the database of the control plane, would have 0 healthy of 1 member, and needs 1. Not healthy: ${PLANE}-c4w7d.`,
    );
  });

  it("is never off on a worker for what is not read, which the confirmation says", () => {
    const every = ["clusters", "machineSets", "kubeadmControlPlanes"] as const;

    for (const kind of every) {
      expect(whyIn("without-topology", WORKER, { pending: [kind] })).toBe("offered");
      expect(whyIn("without-topology", WORKER, { failures: { [kind]: [REFUSED] } })).toBe("offered");
    }
    expect(whyIn("without-topology", WORKER, { refreshes: { machines: REFUSED } })).toBe("offered");
  });

  it("turns off under an open confirmation as another member fails, and warns of one that is not known", () => {
    const { target } = actionsIn(REMEDIATING, `${PLANE}-v5j8k`);
    const planWith = (...changes: readonly Change[]) =>
      deletionPlanOf(actionsIn(REMEDIATING, `${PLANE}-v5j8k`, { changes }), target, duration);

    expect(planWith().problem).toBeUndefined();

    const refused = planWith(member("f2n9s", "EtcdMemberHealthy", "False"));

    expect(refused).toMatchObject({ problem: ETCD_REFUSED.replace("v5j8k", "f2n9s"), then: [], others: [] });
    expect(refused.deleting).toBeUndefined();

    const warned = planWith(member("f2n9s", "EtcdMemberHealthy", "Unknown"));

    expect(warned.problem).toBeUndefined();
    expect(warned.others).toEqual([
      DRAIN_NO_LIMIT,
      onceHealthy(`${PLANE}-f2n9s`),
      `Its control plane may refuse to let it go, with its Pods already moved: whether ${PLANE}-f2n9s is healthy is not known.`,
    ]);
  });

  it("does not say that the Pods have been moved of a Machine whose Pods are not", () => {
    const excluded = on("Machine", annotated("machine.cluster.x-k8s.io/exclude-node-draining"));
    const unknown = member("f2n9s", "EtcdMemberHealthy", "Unknown");

    expect(whyIn(REMEDIATING, `${PLANE}-c4w7d`, { changes: [excluded] })).toBe(
      ETCD_REFUSED.replace(", with its Pods already moved", ""),
    );
    expect(planIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: [excluded, unknown] }).others.at(-1)).toBe(
      `Its control plane may refuse to let it go: whether ${PLANE}-f2n9s is healthy is not known.`,
    );
  });
});

describe("a Machine that is not there any more", () => {
  it("made again under its name is gone, and the DELETE keeps the uid of the click (P3)", () => {
    const { target } = actionsIn("without-topology", WORKER);
    const again = actionsIn("without-topology", WORKER, {
      changes: [on("Machine", (machine) => withMetadata(machine, { uid: "another" }), WORKER)],
    });
    const plan = deletionPlanOf(again, target, duration);

    expect(again.target.uid).toBe("another");
    expect(plan).toMatchObject({
      gone: "The Machine is not there any more.",
      writes: [{ verb: "delete", target: { uid: `Machine/${WORKER}` } }],
      then: [],
      others: [],
      notUndone: [],
    });
    expect(plan.problem).toBeUndefined();
  });

  it("is off with what the toolbar showed last, gone or not read again", () => {
    const shown = actionsIn("without-topology", WORKER);
    const gone = actionsWithout(shown, "gone");
    const unread = actionsWithout(shown, "not-read");

    expect(gone).toEqual({
      ...shown,
      deletion: { state: "off", why: "The Machine is not there any more.", gone: true },
    });
    expect(deletionPlanOf(gone, shown.target, duration)).toMatchObject({ gone: "The Machine is not there any more." });
    expect(deletionPlanOf(gone, shown.target, duration).problem).toBeUndefined();
    expect(unread.deletion).toEqual({
      state: "off",
      why: "The Machine could not be read again, so what this rests on is not known.",
    });
    expect(deletionPlanOf(unread, shown.target, duration)).toMatchObject({
      problem: "The Machine could not be read again, so what this rests on is not known.",
    });
  });
});

describe("what happens then, to its Node", () => {
  const nodeLineOf = (setup: Setup, state = "without-topology", name = WORKER) => thenIn(state, name, setup)[0];
  const noNode = on("Machine", (machine) => withStatus(machine, { nodeRef: undefined }), WORKER);
  const excluded = on("Machine", annotated("machine.cluster.x-k8s.io/exclude-node-draining"), WORKER);
  const cluster = on("Cluster", going);
  const plane = on("KubeadmControlPlane", going);
  const members = on("Machine", going, "freelens-capi-without-topology-control-plane-jxdks");
  const LOST =
    "Its machine goes away. Its Pods are not moved first and its Node is not removed: the Cluster has no other control plane Machine.";
  const goingOf = (kind: string) =>
    `Its machine goes away, and its Pods are not moved first: its ${kind} is being deleted.`;

  it("takes the first line that holds, in the order of the table", () => {
    const all = [noNode, cluster, plane, members, excluded];

    expect(nodeLineOf({ changes: all })).toBe("Its machine goes away.");
    expect(nodeLineOf({ changes: all.slice(1) })).toBe(goingOf("Cluster"));
    expect(nodeLineOf({ changes: all.slice(2) })).toBe(goingOf("KubeadmControlPlane"));
    expect(nodeLineOf({ changes: all.slice(3) })).toBe(LOST);
    expect(nodeLineOf({ changes: all.slice(4) })).toBe(
      "Its Pods are not moved first: it is marked not to be drained. Its Node and its machine go away.",
    );
    expect(nodeLineOf({})).toBe(DRAINED);
  });

  it("counts the Machine itself as leaving, and an externally managed control plane as staying", () => {
    expect(nodeLineOf({}, "healthy", "freelens-capi-healthy-d2lgq-zqlcx")).toBe(LOST);
    // The Cluster of Kamaji has no control plane Machine at all.
    expect(nodeLineOf({}, "kamaji-healthy", "freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss")).toBe(DRAINED);
  });

  it.each([
    ["clusters", "its Cluster"],
    ["kubeadmControlPlanes", "its control plane"],
  ] as const)("says that the %s were not read, or are still loading", (kind, what) => {
    const start = "Its machine goes away. Whether its Pods are moved first is not known:";

    // Before the mark not to be drained.
    expect(nodeLineOf({ failures: { [kind]: [REFUSED] }, changes: [excluded] })).toBe(`${start} ${what} was not read.`);
    expect(nodeLineOf({ pending: [kind] })).toBe(`${start} ${what} is still loading.`);
    expect(nodeLineOf({ pending: [kind], changes: [noNode] })).toBe("Its machine goes away.");
  });

  it("says that the list of the Machines was not read", () => {
    expect(nodeLineOf({ refreshes: { machines: REFUSED } })).toBe(
      "Its machine goes away. Whether its Pods are moved first is not known: the list of its Machines was not read.",
    );
  });
});

describe("what happens then, in its place", () => {
  const successorIn = (state: string, name: string, setup: Setup = {}) => thenIn(state, name, setup).slice(1);
  it("is a new one of its MachineSet, of its MachineDeployment under OnDelete, or none past the number (F5)", () => {
    const surplus = ["No new one is made: its MachineSet has more Machines than it wants."];

    expect(successorIn("without-topology", WORKER)).toEqual([NEW_FROM_SET]);
    expect(successorIn("rollout-states", ON_DELETE)).toEqual([NEW_FROM_DEPLOYMENT]);
    expect(successorIn("without-topology", WORKER, { changes: [on("MachineSet", replicas(1))] })).toEqual(surplus);
    expect(successorIn("rollout-states", ON_DELETE, { changes: [on("MachineSet", replicas(0))] })).toEqual(surplus);
  });

  it("is told by the Machines that stay, and waits for the others that are going (F5)", () => {
    const wants = (count: number) => on("MachineSet", replicas(count));
    const otherGoes = on("Machine", going, `${WORKER.slice(0, -5)}mts4f`);
    const both = (state: string, name: string, ...changes: readonly Change[]) => [
      successorIn(state, name, { changes }),
      holdsIn(state, name, { changes }),
    ];

    // As a scale down to 1 is while the one that it took still drains.
    expect(both("without-topology", WORKER, wants(1), otherGoes)).toEqual([
      [NEW_FROM_SET],
      [DRAIN_NO_LIMIT, OTHERS_GOING],
    ]);
    // With both going it has fewer than it wants as soon as the first is gone.
    expect(both("without-topology", WORKER, otherGoes)).toEqual([[NEW_FROM_SET], [DRAIN_NO_LIMIT]]);
    expect(both("without-topology", WORKER, wants(0), otherGoes)).toEqual([
      ["No new one is made: its MachineSet has more Machines than it wants."],
      [DRAIN_NO_LIMIT],
    ]);
    // As the project wrote it: 1 wanted of the 2 that are there, and 2 of 3, each with one that is going.
    expect(both("scaling-down", "freelens-capi-scaling-down-md-0-97cl7-8p6v4-p7958")).toEqual([
      [NEW_FROM_SET],
      [DRAIN_NO_LIMIT, OTHERS_GOING],
    ]);
    for (const suffix of ["9tqlz", "g4mcx"]) {
      const name = `freelens-capi-machine-states-md-0-h6t4w-n8vkb-${suffix}`;

      expect(successorIn("machine-states", name), suffix).toEqual([NEW_FROM_SET]);
      expect(holdsIn("machine-states", name), suffix).toContain(OTHERS_GOING);
    }
    // An older one that makes none keeps its number as long as it has as many, those that are going counted.
    expect(both("rollout-states", ON_DELETE, wants(1), on("Machine", going, `${ON_DELETE.slice(0, -5)}dfvcj`))).toEqual(
      [[NEW_FROM_DEPLOYMENT], [DRAIN_NO_LIMIT, OTHERS_GOING]],
    );
  });

  it("is of the MachineDeployment where the checks refuse the version of its older MachineSet, which stays (F5)", () => {
    const older = OF_OLDER_SET.slice(0, -6);
    const upgrading = on("KubeadmControlPlane", (plane) =>
      withStatus(plane, { version: "v1.35.2", versions: [{ version: "v1.35.2", replicas: 1 }] }),
    );
    const successorWith = ({ changes = [], ...setup }: Setup = {}) =>
      successorIn("topology-states", OF_OLDER_SET, { ...setup, changes: [halfway, ...changes] });

    expect(successorWith()).toEqual([NEW_FROM_DEPLOYMENT]);
    // While its control plane upgrades too, which is what the checks ask before the versions.
    expect(successorWith({ changes: [upgrading] })).toEqual([NEW_FROM_DEPLOYMENT]);
    expect(holdsIn("topology-states", OF_OLDER_SET, { changes: [halfway, upgrading] }).at(-1)).toBe(
      "The control plane is upgrading: the new one can wait until it is done.",
    );
    // One that is refused nothing makes it, and so does the current one, whose version is to be that of the other.
    expect(successorWith({ changes: [versioned(older, "v1.36.4")] })).toEqual([NEW_FROM_OLDER_SET]);
    expect(successorIn("topology-deferred", "freelens-capi-topology-deferred-md-1-h4dxw-z6rqk-s8nlc")).toEqual([
      NEW_FROM_SET,
    ]);
    // With no control plane or no MachineDeployment read, nothing says that it leaves it, and with no MachineDeployment
    // nothing says that it is an older one.
    expect(successorWith({ failures: { kubeadmControlPlanes: [REFUSED] } })).toEqual([NEW_FROM_OLDER_SET]);
    expect(successorWith({ failures: { machineDeployments: [REFUSED] } })).toEqual([NEW_FROM_SET]);
  });

  it("is none where the current MachineSet asks already for all that the MachineDeployment wants (F5)", () => {
    const none = ["No new one is made: its MachineDeployment has more Machines than it wants."];
    const wants = (count: number | undefined) => [on("MachineDeployment", replicas(count))];

    // As at the end of every rollout with a surge, which with 1 Machine is all of it.
    expect(successorIn("topology-states", OF_OLDER_SET)).toEqual(none);
    expect(successorIn("rollout-states", ON_DELETE, { changes: wants(0) })).toEqual(none);
    // It still makes its own while it has not all that it asks for, or loses one again.
    const ofCurrent = `${CURRENT_SET}-w7fzp`;

    expect(
      successorIn("topology-states", OF_OLDER_SET, { without: ({ metadata }) => metadata.name === ofCurrent }),
    ).toEqual([NEW_FROM_DEPLOYMENT]);
    expect(successorIn("topology-states", OF_OLDER_SET, { changes: [on("Machine", going, ofCurrent)] })).toEqual([
      NEW_FROM_DEPLOYMENT,
    ]);
    // One that is missing says nothing of it.
    expect(successorIn("topology-states", OF_OLDER_SET, { changes: wants(undefined) })).toEqual([NEW_FROM_DEPLOYMENT]);
    expect(
      successorIn("topology-states", OF_OLDER_SET, { without: ({ metadata }) => metadata.name === CURRENT_SET }),
    ).toEqual([NEW_FROM_DEPLOYMENT]);
    // An older one that is refused nothing makes its own, whatever the current one asks for, and what the older one is
    // to do comes first.
    const older = OF_OLDER_SET.slice(0, -6);
    const successorWith = (change: Change) => successorIn("topology-states", OF_OLDER_SET, { changes: [change] });

    expect(successorWith(versioned(older, "v1.36.4"))).toEqual([NEW_FROM_OLDER_SET]);
    expect(successorWith(on("MachineSet", going, older))).toEqual(["No new one is made."]);
    expect(successorWith(on("MachineSet", replicas(0), older))).toEqual([
      "No new one is made: its MachineSet has more Machines than it wants.",
    ]);
  });

  describe("is none of an older MachineSet where the rollout takes one off its number meanwhile (F5)", () => {
    const DEPLOYMENT = "freelens-capi-rolling-out-md-0-t96dp";
    const OLDER = `${DEPLOYMENT}-xkg62`;
    const CURRENT = `${DEPLOYMENT}-k525t`;
    const ONE = `${OLDER}-kkdsc`;
    const OTHER = `${OLDER}-tfl6d`;
    const TAKEN = "Its MachineSet makes no new one: the rollout was to take one of its Machines away anyway.";
    type Counts = readonly [asked: number, available: number, has?: number];
    const counts = (name: string, [replicas, availableReplicas, has = replicas]: Counts) =>
      on("MachineSet", (set) => withStatus(withSpec(set, { replicas }), { replicas: has, availableReplicas }), name);
    // What the MachineDeployment wants, its surge, how many it lets be unavailable, and the two MachineSets.
    const step = (wanted: number, maxSurge: number, maxUnavailable: number, older: Counts, current: Counts) => [
      on("MachineDeployment", (deployment) =>
        withSpec(deployment, {
          replicas: wanted,
          rollout: { strategy: { type: "RollingUpdate", rollingUpdate: { maxSurge, maxUnavailable } } },
        }),
      ),
      counts(OLDER, older),
      counts(CURRENT, current),
    ];
    const otherGoes = on("Machine", going, OTHER);
    const otherFails = on("Machine", (machine) => withCondition(machine, "Available", { status: "False" }), OTHER);
    const newWorks = on(
      "Machine",
      (machine) => withCondition(machine, "Available", { status: "True" }),
      `${CURRENT}-b5t8n`,
    );
    const pausedSet = (name: string) => on("MachineSet", pausedAlone, name);
    const rollouts = on("MachineDeployment", (deployment) => withSpec(deployment, { paused: true }));
    const onDelete = on("MachineDeployment", (deployment) =>
      withSpec(deployment, { rollout: { strategy: { type: "OnDelete" } } }),
    );
    const upgrading = on("KubeadmControlPlane", (plane) =>
      withStatus(plane, { version: "v1.36.4", versions: [{ version: "v1.36.4", replicas: 1 }] }),
    );
    // The last of the older ones, with the surge of 2 that lets the current one have both of its own before they go.
    const last = [...step(2, 2, 0, [1, 1, 2], [2, 2]), otherGoes];
    // One of the older ones does not work, and the new one is not there yet.
    const failing = [...step(2, 1, 1, [2, 1], [1, 0]), otherFails];

    it.each<[of: string, changes: readonly Change[], name: string]>([
      ["the last one, as another still goes", last, ONE],
      ["the last one, as one of the new ones still goes", [...step(1, 1, 0, [1, 1, 2], [1, 1, 2]), otherGoes], ONE],
      ["the last one that works", failing, ONE],
      ["one that does not, while the checks hold the new ones", [...failing, upgrading], OTHER],
      ["one of more than the rollout keeps, as others still go", step(4, 2, 2, [2, 2, 4], [2, 2]), ONE],
      ["one that holds the rollout, after a lower number", step(2, 1, 0, [2, 2, 3], [1, 1]), ONE],
      ["the last one, while the checks hold it and it is paused", [...last, upgrading, pausedSet(OLDER)], ONE],
    ])("as %s", (_of, changes, name) => {
      expect(successorIn("rolling-out", name, { changes })).toEqual([TAKEN]);
      expect(holdsIn("rolling-out", name, { changes }).filter((line) => line.includes("new one"))).toEqual([]);
    });

    it.each<[of: string, changes: readonly Change[], name: string, waits: readonly string[]]>([
      ["as the project wrote it", [], ONE, []],
      [
        "at a step with the limits of the project",
        [...step(2, 1, 0, [1, 1, 2], [1, 1]), otherGoes],
        ONE,
        [OTHERS_GOING],
      ],
      ["of one that does not work, as the other one stays", failing, OTHER, []],
      ["in the place of each of two that go", [...step(2, 1, 1, [2, 1], [1, 0]), otherGoes], ONE, []],
      ["while the current one can still grow", step(3, 2, 0, [2, 2, 3], [2, 2]), ONE, []],
      ["while the rollout waits for a new one", step(3, 1, 1, [2, 2, 3], [2, 1]), ONE, []],
      ["with the rollouts paused at the last step, which goes on", [...last, rollouts], ONE, [OTHERS_GOING]],
      [
        "with its MachineSet paused",
        [...last, pausedSet(OLDER)],
        ONE,
        ["Its MachineSet is paused: no new one is made until the pause ends.", OTHERS_GOING],
      ],
      [
        "with the current one paused before its last",
        [...step(2, 1, 0, [1, 1, 2], [2, 1, 1]), otherGoes, pausedSet(CURRENT)],
        ONE,
        [OTHERS_GOING],
      ],
      [
        "with the current one paused past its number",
        [...step(1, 1, 0, [1, 1, 2], [1, 2, 2]), otherGoes, pausedSet(CURRENT)],
        ONE,
        [OTHERS_GOING],
      ],
    ])("and a new one, unless the rollout goes on first, %s", (_of, changes, name, waits) => {
      expect(successorIn("rolling-out", name, { changes })).toEqual([NEW_FROM_OLDER_SET]);
      expect(holdsIn("rolling-out", name, { changes }).filter((line) => line.includes("new one"))).toEqual(waits);
    });

    it.each<[of: string, changes: readonly Change[], name: string, waits: readonly string[]]>([
      ["with the MachineDeployment paused", [...last, on("MachineDeployment", pausedAlone)], ONE, [OTHERS_GOING]],
      [
        "with the rollouts paused before the last step",
        [...step(3, 2, 0, [1, 1, 2], [2, 2]), otherGoes, rollouts],
        ONE,
        [OTHERS_GOING],
      ],
      ["under OnDelete, while nothing tells it to make none", [...last, onDelete], ONE, [OTHERS_GOING]],
      ["of the current one", [...step(3, 2, 2, [2, 2, 4], [1, 1]), newWorks], `${CURRENT}-b5t8n`, []],
    ])("and a new one, whatever the rollout does, %s", (_of, changes, name, waits) => {
      expect(successorIn("rolling-out", name, { changes })).toEqual([NEW_FROM_SET]);
      expect(holdsIn("rolling-out", name, { changes }).filter((line) => line.includes("new one"))).toEqual(waits);
    });

    it("and a new one where the rollouts are paused and the current one was not found", () => {
      const without = ({ metadata }: KubeObject) => metadata.name === CURRENT;

      expect(successorIn("rolling-out", ONE, { changes: [...last, rollouts], without })).toEqual([NEW_FROM_SET]);
    });
  });

  it("is not known while its MachineSet, its number or its Machines are not read", () => {
    const unread = ["Its MachineSet was not read, so whether a new one is made is not known."];

    expect(successorIn("without-topology", WORKER, { failures: { machineSets: [REFUSED] } })).toEqual(unread);
    expect(successorIn("without-topology", WORKER, { without: ({ kind }) => kind === "MachineSet" })).toEqual(unread);
    expect(successorIn("without-topology", WORKER, { refreshes: { machines: REFUSED } })).toEqual(unread);
    expect(successorIn("without-topology", WORKER, { changes: [on("MachineSet", replicas(undefined))] })).toEqual(
      unread,
    );
  });

  it("is none of an owner that is being deleted", () => {
    const none = ["No new one is made."];

    expect(successorIn("without-topology", WORKER, { changes: [on("MachineSet", going)] })).toEqual(none);
    expect(successorIn("machine-pools", "worker-bpnyd0", { changes: [on("MachinePool", going)] })).toEqual(none);
    // Its etcd member goes with it, and nobody removes it.
    expect(successorIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: [on("KubeadmControlPlane", going)] })).toEqual(none);
  });

  it("is of the provider for a Machine of a MachinePool, with the number when that was read (F7)", () => {
    expect(successorIn("machine-pools", "worker-bpnyd0", { failures: { machinePools: [REFUSED] } })).toEqual([
      "Its infrastructure provider decides whether a new one is made.",
    ]);
  });

  it("is a new one of its KubeadmControlPlane, or none past the number, and says what etcd loses", () => {
    const REMOVED = "Its etcd member is removed.";
    const NEW = "Once it is gone, its control plane makes a new one. Until then it has one member less.";
    const external = on("Machine", (machine) => withSpec(machine, { readinessGates: [] }));
    const settled = on("KubeadmControlPlane", rollingOut("False"));

    expect(successorIn(REMEDIATING, `${PLANE}-v5j8k`)).toEqual([REMOVED, NEW]);
    expect(successorIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: [external] })).toEqual([NEW]);
    expect(
      successorIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: [on("KubeadmControlPlane", replicas(1)), settled] }),
    ).toEqual([REMOVED, "No new one is made: its KubeadmControlPlane has more Machines than it wants."]);
    expect(successorIn(REMEDIATING, `${PLANE}-v5j8k`, { failures: { kubeadmControlPlanes: [REFUSED] } })).toEqual([
      "Its KubeadmControlPlane was not read, so whether a new one is made is not known.",
    ]);
  });

  it("can still be a new one of a KubeadmControlPlane past its number that is replacing its Machines", () => {
    const REPLACING = "Its control plane is replacing its Machines, and can still make a new one.";
    const past = on("KubeadmControlPlane", replicas(1));
    const rolling = on("KubeadmControlPlane", rollingOut("True"));
    const settled = on("KubeadmControlPlane", rollingOut("False"));
    const upgrading = on("KubeadmControlPlane", (plane) => withSpec(plane, { version: "v1.99.0" }));
    const lineWith = (...changes: readonly Change[]) => successorIn(REMEDIATING, `${PLANE}-v5j8k`, { changes }).at(-1);

    expect(lineWith(past, rolling)).toBe(REPLACING);
    expect(lineWith(past, settled, upgrading)).toBe(REPLACING);
    // At its number it makes one for certain.
    expect(lineWith(rolling)).toBe(
      "Once it is gone, its control plane makes a new one. Until then it has one member less.",
    );
  });

  it("has no line on the etcd member of a Machine with no Node, nor of the only one of its control plane", () => {
    const REMOVED = "Its etcd member is removed.";
    const noNode = on("Machine", (machine) => withStatus(machine, { nodeRef: undefined }), `${PLANE}-v5j8k`);
    const alone = (object: KubeObject) =>
      object.kind === "Machine" && [`${PLANE}-c4w7d`, `${PLANE}-f2n9s`].includes(object.metadata.name);

    expect(successorIn(REMEDIATING, `${PLANE}-v5j8k`)).toContain(REMOVED);
    expect(successorIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: [noNode] })).not.toContain(REMOVED);
    expect(successorIn(REMEDIATING, `${PLANE}-v5j8k`, { without: alone })).not.toContain(REMOVED);
  });

  it("is of another control plane, by its kind", () => {
    const change = on(
      "Machine",
      controlledBy("controlplane.cluster.x-k8s.io/v1alpha1", "OtherControlPlane"),
      `${PLANE}-v5j8k`,
    );

    expect(successorIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: [change] })).toEqual([
      "Its OtherControlPlane decides whether a new one is made.",
    ]);
  });
});

describe("what can hold it", () => {
  const PAUSED = "It is paused, by itself or with its Cluster: nothing moves until the pause ends.";
  const PRE_DRAIN = "pre-drain.delete.hook.machine.cluster.x-k8s.io";
  const PRE_TERMINATE = "pre-terminate.delete.hook.machine.cluster.x-k8s.io";
  const limitsOf = (name: string, ...[drain, volumes, node]: readonly (number | undefined)[]) =>
    on(
      "Machine",
      (machine) =>
        withSpec(machine, {
          deletion: {
            nodeDrainTimeoutSeconds: drain,
            nodeVolumeDetachTimeoutSeconds: volumes,
            nodeDeletionTimeoutSeconds: node,
          },
        }),
      name,
    );
  const limits = (...seconds: readonly (number | undefined)[]) => limitsOf(WORKER, ...seconds);
  const notDrained = on("Machine", annotated("machine.cluster.x-k8s.io/exclude-node-draining"), WORKER);
  const noVolumes = on("Machine", annotated("machine.cluster.x-k8s.io/exclude-wait-for-node-volume-detach"), WORKER);
  const noNode = on("Machine", (machine) => withStatus(machine, { nodeRef: undefined }), WORKER);
  const probeFails = on("Cluster", (cluster) => withCondition(cluster, "RemoteConnectionProbe", { status: "False" }));
  const DRAIN_LIMIT = "After <600000> it stops waiting for the Pods.";
  const DRAIN_ALONE = "After <600000> it stops waiting for the Pods, and goes on.";
  const VOLUMES_NO_LIMIT =
    "The volumes of its Node have to be detached first, with no limit of time: a Pod that stays keeps its own.";
  const VOLUMES_LIMIT = "The volumes of its Node have to be detached first: it waits for <300000> at most.";
  const UNREACHABLE = "The workload cluster does not answer: the deletion can wait for as long as that lasts.";
  const UNREACHABLE_LIMIT =
    "The workload cluster does not answer: the deletion can wait well past these limits, then it goes on by itself.";
  const NOT_AVAILABLE =
    "The new Machines of its MachineDeployment are not all available: the new one can wait until they are.";

  // A limit of 0 is none. `unreachable`: the line of a workload cluster that does not answer.
  it.each<[of: string, changes: readonly Change[], waits: readonly string[], unreachable: string | undefined]>([
    ["drained with no limit", [], [DRAIN_NO_LIMIT], UNREACHABLE],
    ["drained with a limit of 0", [limits(0)], [DRAIN_NO_LIMIT], UNREACHABLE],
    ["drained with no limit, its volumes with one", [limits(0, 300)], [DRAIN_NO_LIMIT], UNREACHABLE],
    ["drained with a limit, its volumes with none", [limits(600)], [DRAIN_LIMIT, VOLUMES_NO_LIMIT], UNREACHABLE],
    ["drained with a limit, its volumes with 0", [limits(600, 0)], [DRAIN_LIMIT, VOLUMES_NO_LIMIT], UNREACHABLE],
    ["drained with both", [limits(600, 300)], [DRAIN_LIMIT, VOLUMES_LIMIT], UNREACHABLE_LIMIT],
    ["drained with a limit, its volumes left out", [limits(600), noVolumes], [DRAIN_ALONE], UNREACHABLE_LIMIT],
    ["not drained", [limits(600), notDrained], [VOLUMES_NO_LIMIT], UNREACHABLE],
    ["not drained, its volumes with a limit", [limits(0, 300), notDrained], [VOLUMES_LIMIT], UNREACHABLE_LIMIT],
    ["neither drained nor waited for", [notDrained, noVolumes], [], undefined],
    ["with no Node", [limits(600), noNode], [], undefined],
    // The Node is deleted for 10 seconds at most, unless its own limit is 0.
    ["whose Node has a limit too", [limits(600, 300, 10)], [DRAIN_LIMIT, VOLUMES_LIMIT], UNREACHABLE_LIMIT],
    ["whose Node has none", [limits(600, 300, 0)], [DRAIN_LIMIT, VOLUMES_LIMIT], UNREACHABLE],
    ["whose Node has none, and nothing else to wait for", [limits(0, 0, 0), notDrained, noVolumes], [], UNREACHABLE],
    ["with no Node, which has none", [limits(600, 300, 0), noNode], [], undefined],
  ])("is the drain, then the volumes, of a Machine %s", (_, changes, waits, unreachable) => {
    expect(holdsIn("without-topology", WORKER, { changes })).toEqual(waits);
    expect(holdsIn("without-topology", WORKER, { changes: [...changes, probeFails] })).toEqual([
      ...waits,
      ...(unreachable === undefined ? [] : [unreachable]),
    ]);
  });

  // Its control plane takes its hook off once it has reached the workload cluster, however long that takes.
  it("is a workload cluster that does not answer, with no limit, for a Machine of a KubeadmControlPlane", () => {
    const name = `${PLANE}-v5j8k`;
    const both = limitsOf(name, 600, 300, 10);
    const waits = [DRAIN_LIMIT, VOLUMES_LIMIT];
    const of = (...changes: readonly Change[]) => holdsIn(REMEDIATING, name, { changes: [probeFails, ...changes] });
    const excluded = annotated(
      "machine.cluster.x-k8s.io/exclude-node-draining",
      "machine.cluster.x-k8s.io/exclude-wait-for-node-volume-detach",
    );
    const noHook = on("Machine", (machine) => withMetadata(machine, { annotations: {} }), name);

    expect(of(both)).toEqual([...waits, UNREACHABLE]);
    expect(of(both, on("Machine", excluded, name))).toEqual([UNREACHABLE]);
    expect(
      of(
        both,
        on("Machine", (machine) => withStatus(machine, { nodeRef: undefined }), name),
      ),
    ).toEqual([UNREACHABLE]);
    // Without that hook nothing waits for it, and one that is being deleted takes it off as it is.
    expect(of(both, noHook)).toEqual([...waits, UNREACHABLE_LIMIT]);
    expect(of(both, on("KubeadmControlPlane", going))).toEqual([]);
  });

  it("is each hook but that of its control plane, in their order", () => {
    const hooks = annotated(`${PRE_TERMINATE}/b`, `${PRE_DRAIN}/c`, `${PRE_TERMINATE}/kcp-cleanup`, "example.com/a");
    const both = `It waits until somebody takes off: ${PRE_DRAIN}/c and ${PRE_TERMINATE}/b.`;

    expect(holdsIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: [on("Machine", hooks)] })).toEqual([DRAIN_NO_LIMIT, both]);
    // On a Machine of no KubeadmControlPlane nobody takes that one off.
    expect(holdsIn("without-topology", WORKER, { changes: [on("Machine", hooks)] })).toEqual([
      DRAIN_NO_LIMIT,
      `It waits until somebody takes off: ${PRE_DRAIN}/c, ${PRE_TERMINATE}/b and ${PRE_TERMINATE}/kcp-cleanup.`,
    ]);
  });

  it.each<[of: string, setup: Setup, waited: boolean]>([
    ["whose Cluster is deleting", { changes: [on("Cluster", going)] }, false],
    ["whose control plane is deleting", { changes: [on("KubeadmControlPlane", going)] }, false],
    [
      "with no other control plane Machine",
      { changes: [on("Machine", going, "freelens-capi-without-topology-control-plane-jxdks")] },
      false,
    ],
    [
      "with no Node and no providerID",
      { changes: [noNode, on("Machine", (machine) => withSpec(machine, { providerID: undefined }))] },
      false,
    ],
    // By its providerID the controller looks for the Node once more, unless the Cluster is deleting.
    ["with no Node and a providerID", { changes: [noNode] }, true],
    ["with no Node and a providerID, whose Cluster is deleting", { changes: [noNode, on("Cluster", going)] }, false],
    ["whose Cluster was not read", { failures: { clusters: [REFUSED] } }, true],
  ])("is a hook before the drain only where the Node can be drained: of a Machine %s", (_, setup, waited) => {
    const hooks = on("Machine", annotated(`${PRE_DRAIN}/c`, `${PRE_TERMINATE}/b`), WORKER);
    const names = waited ? `${PRE_DRAIN}/c and ${PRE_TERMINATE}/b` : `${PRE_TERMINATE}/b`;

    expect(holdsIn("without-topology", WORKER, { ...setup, changes: [...(setup.changes ?? []), hooks] })).toEqual([
      `It waits until somebody takes off: ${names}.`,
    ]);
  });

  it("is a pause: of the Machine, or else of the one that owns it", () => {
    const machine = on("Machine", pausedAlone);
    const set = on("MachineSet", pausedAlone);
    const plane = on("KubeadmControlPlane", pausedAlone);

    expect(holdsIn("without-topology", WORKER, { changes: [machine, set] })).toEqual([DRAIN_NO_LIMIT, PAUSED]);
    expect(holdsIn("without-topology", WORKER, { changes: [set] })).toEqual([
      DRAIN_NO_LIMIT,
      "Its MachineSet is paused: no new one is made until the pause ends.",
    ]);
    expect(holdsIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: [machine, plane] })).toEqual([DRAIN_NO_LIMIT, PAUSED]);
    expect(holdsIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: [plane] })).toEqual([
      DRAIN_NO_LIMIT,
      "Its control plane is paused: the deletion stops halfway, with the Pods already moved, until the pause ends.",
    ]);
    // Of one whose Pods are not moved, no line says that they have been.
    expect(
      holdsIn(REMEDIATING, `${PLANE}-v5j8k`, {
        changes: [plane, on("Machine", annotated("machine.cluster.x-k8s.io/exclude-node-draining"))],
      }),
    ).toEqual([VOLUMES_NO_LIMIT, "Its control plane is paused: the deletion stops halfway until the pause ends."]);
    // Not of a worker, which its control plane does not delete.
    expect(holdsIn("without-topology", WORKER, { changes: [plane] })).toEqual([DRAIN_NO_LIMIT]);
    expect(holdsIn("paused", "freelens-capi-paused-md-0-vzf8f-62l5g-w9zwm")).toContain(PAUSED);
  });

  it("is a pause of the MachineDeployment that makes the new one, or of its rollouts alone (F5)", () => {
    const whole = on("MachineDeployment", pausedAlone);
    const rollouts = on("MachineDeployment", (deployment) => withSpec(deployment, { paused: true }));
    const SET = "Its MachineSet is paused: no new one is made until the pause ends.";
    const WHOLE = "Its MachineDeployment is paused: no new one is made until the pause ends.";
    const ROLLOUTS = "The rollouts of its MachineDeployment are paused: no new one is made until they are resumed.";
    const holdsWith = (...changes: readonly Change[]) => holdsIn("rollout-states", ON_DELETE, { changes });

    expect(holdsWith()).toEqual([DRAIN_NO_LIMIT]);
    expect(holdsWith(whole)).toEqual([DRAIN_NO_LIMIT, WHOLE]);
    expect(holdsWith(rollouts)).toEqual([DRAIN_NO_LIMIT, ROLLOUTS]);
    // One line alone, from the Machine up.
    expect(holdsWith(rollouts, whole)).toEqual([DRAIN_NO_LIMIT, WHOLE]);
    expect(holdsWith(rollouts, on("MachineSet", pausedAlone))).toEqual([DRAIN_NO_LIMIT, SET]);
    // The current MachineSet, which is to make it, last.
    const current = on("MachineSet", pausedAlone, "freelens-capi-rollout-states-on-delete-9tgkt");

    expect(holdsWith(current)).toEqual([
      DRAIN_NO_LIMIT,
      "The current MachineSet of its MachineDeployment is paused: no new one is made until the pause ends.",
    ]);
    expect(holdsWith(current, rollouts)).toEqual([DRAIN_NO_LIMIT, ROLLOUTS]);
    expect(holdsWith(current, on("MachineSet", replicas(0)))).toEqual([DRAIN_NO_LIMIT]);
    expect(holdsWith(rollouts, on("Machine", pausedAlone))).toEqual([DRAIN_NO_LIMIT, PAUSED]);
    // Not where no new one is made, nor where its MachineSet makes it, which no pause of its MachineDeployment stops.
    expect(holdsWith(rollouts, on("MachineSet", replicas(0)))).toEqual([DRAIN_NO_LIMIT]);
    expect(holdsIn("without-topology", WORKER, { changes: [rollouts, whole] })).toEqual([DRAIN_NO_LIMIT]);
    expect(
      holdsIn("rollout-states", ON_DELETE, { changes: [rollouts], failures: { machineDeployments: [REFUSED] } }),
    ).toEqual([DRAIN_NO_LIMIT]);
  });

  it("is what holds the current MachineSet alone, once that has the whole number to make (F5)", () => {
    const ofCurrent = `${CURRENT_SET}-w7fzp`;
    const linesWith = (setup: Setup) =>
      holdsIn("topology-states", OF_OLDER_SET, setup).filter((line) => line.includes("new one"));
    const without = ({ metadata }: KubeObject) => metadata.name === ofCurrent;
    const goes = on("Machine", going, ofCurrent);
    const OTHERS_OF_CURRENT =
      "Other Machines of its MachineDeployment are being deleted already: the new one can wait until they are gone too.";

    // Neither a pause of the rollout nor one of the older MachineSet, which has nothing left to give.
    for (const pause of [
      on("MachineDeployment", (deployment) => withSpec(deployment, { paused: true })),
      on("MachineDeployment", pausedAlone),
      on("MachineSet", pausedAlone, OF_OLDER_SET.slice(0, -6)),
    ]) {
      expect(thenIn("topology-states", OF_OLDER_SET, { changes: [pause], without }).at(-1)).toBe(NEW_FROM_DEPLOYMENT);
      expect(linesWith({ changes: [pause], without })).toEqual([]);
      expect(linesWith({ changes: [pause, goes] })).toEqual([OTHERS_OF_CURRENT]);
    }
    expect(linesWith({ changes: [on("MachineSet", pausedAlone, CURRENT_SET)], without })).toEqual([
      "The current MachineSet of its MachineDeployment is paused: no new one is made until the pause ends.",
    ]);
    // Its own that are going count until they are gone, and one that it lacks besides is made at once.
    expect(linesWith({ changes: [goes] })).toEqual([OTHERS_OF_CURRENT]);
    expect(
      linesWith({
        changes: [goes, on("MachineDeployment", replicas(2)), on("MachineSet", replicas(2), CURRENT_SET)],
      }),
    ).toEqual([]);
  });

  it("is a control plane that is busy, for a Machine of a MachineSet alone", () => {
    const words = (activity: string) => `The control plane is ${activity}: the new one can wait until it is done.`;
    const PROVISIONING = "freelens-capi-provisioning-md-0-5cs96-hbvpm-c26hp";
    const unstarted = on("KubeadmControlPlane", (plane) =>
      withStatus(plane, { version: undefined, versions: undefined }),
    );

    expect(holdsIn("kamaji-upgrading", "freelens-capi-kamaji-upgrading-md-0-s75j7-bv944")).toEqual([
      DRAIN_NO_LIMIT,
      words("upgrading"),
    ]);
    // Until it reports a version, which its first Machine gives it, whatever that one does.
    expect(holdsIn("provisioning", PROVISIONING)).toEqual([]);
    expect(holdsIn("provisioning", PROVISIONING, { changes: [unstarted] })).toEqual([words("provisioning")]);
    expect(
      holdsIn("kamaji-upgrading", "freelens-capi-kamaji-upgrading-md-0-s75j7-bv944", {
        changes: [on("Machine", (machine) => withMetadata(machine, { ownerReferences: [] }))],
      }),
    ).toEqual([DRAIN_NO_LIMIT]);
  });

  it("is an upgrade that the control plane waits for, or two versions, for a Machine of a MachineSet", () => {
    const DEFERRED = "freelens-capi-topology-deferred-md-1-h4dxw-z6rqk-s8nlc";
    const skipping = on("MachineSet", (set) =>
      withMetadata(set, {
        annotations: { ...set.metadata.annotations, "machineset.cluster.x-k8s.io/skip-preflight-checks": "All" },
      }),
    );

    expect(holdsIn("topology-hook-blocked", "freelens-capi-topology-hook-blocked-md-0-5z68p-lg7kt-9bxlj")).toEqual([
      DRAIN_NO_LIMIT,
      "The control plane waits for its upgrade to v1.37.0: the new one can wait until it is done.",
    ]);
    expect(holdsIn("topology-deferred", DEFERRED)).toEqual([
      DRAIN_NO_LIMIT,
      "Its MachineSet is at v1.36.4 and the control plane at v1.37.0: the new one can wait until they are the same.",
    ]);
    expect(holdsIn("topology-deferred", DEFERRED, { changes: [skipping] })).toEqual([DRAIN_NO_LIMIT]);
    expect(holdsIn("topology-deferred", "freelens-capi-topology-deferred-md-0-t5lqx-gw8nd-f2kzr")).toEqual([
      DRAIN_NO_LIMIT,
    ]);
  });

  it("takes the version of the MachineSet that makes the new one, where its own makes none (F5)", () => {
    const setOf = (name: string, version: string) =>
      versioned(`freelens-capi-rollout-states-on-delete-${name}`, version);
    const newer = setOf("9tgkt", "v1.38.0");

    expect(holdsIn("rollout-states", ON_DELETE, { changes: [setOf("wrd8d", "v1.36.4")] })).toEqual([DRAIN_NO_LIMIT]);
    expect(holdsIn("rollout-states", ON_DELETE, { changes: [newer] })).toEqual([
      DRAIN_NO_LIMIT,
      "Its MachineDeployment is at v1.38.0 and the control plane at v1.37.0: the new one can wait until they are the same.",
    ]);
    // Which one makes it is not known then.
    for (const kind of ["machineDeployments", "machineSets"] as const) {
      expect(holdsIn("rollout-states", ON_DELETE, { changes: [newer], failures: { [kind]: [REFUSED] } })).toEqual([
        DRAIN_NO_LIMIT,
      ]);
    }
  });

  it("is what holds the MachineDeployment, where the version of its older MachineSet is refused (F5)", () => {
    const available = on("MachineSet", (set) => withStatus(set, { availableReplicas: 1 }), CURRENT_SET);
    const holdsWith = (...changes: readonly Change[]) =>
      holdsIn("topology-states", OF_OLDER_SET, { changes: [halfway, available, ...changes] });
    const rollouts = on("MachineDeployment", (deployment) => withSpec(deployment, { paused: true }));
    const waits = [
      "After <300000> it stops waiting for the Pods.",
      "The volumes of its Node have to be detached first: it waits for <120000> at most.",
    ];

    // Never that the version of the older one waits to be the same.
    expect(holdsWith()).toEqual(waits);
    expect(holdsWith(versioned(CURRENT_SET, "v1.35.2"))).toEqual([
      ...waits,
      "Its MachineDeployment is at v1.35.2 and the control plane at v1.36.4: the new one can wait until they are the same.",
    ]);
    expect(holdsWith(rollouts)).toEqual([
      ...waits,
      "The rollouts of its MachineDeployment are paused: no new one is made until they are resumed.",
    ]);
  });

  it("is a rollout that waits for its new Machines, where the MachineDeployment makes the new one (F5)", () => {
    const linesOf = (state: string, name: string, ...changes: readonly Change[]) =>
      holdsIn(state, name, { changes }).filter((line) => line.includes("new one"));
    const inOlder = (...changes: readonly Change[]) => linesOf("topology-states", OF_OLDER_SET, ...changes);
    const counts = (replicas: number | undefined, availableReplicas: number | undefined) =>
      on("MachineSet", (set) => withStatus(withSpec(set, { replicas }), { availableReplicas }), CURRENT_SET);

    // As the project wrote it, its current MachineSet has 1 Machine, not available yet.
    expect(inOlder(halfway)).toEqual([NOT_AVAILABLE]);
    expect(inOlder(halfway, counts(1, undefined))).toEqual([NOT_AVAILABLE]);
    expect(inOlder(halfway, counts(1, 1))).toEqual([]);
    expect(inOlder(halfway, counts(undefined, undefined))).toEqual([]);
    // Where none is made nothing holds it.
    expect(inOlder()).toEqual([]);
    // One that has got the whole number waits for no step of the rollout, but for its own checks, as while the control
    // plane upgrades.
    const without = ({ metadata }: KubeObject) => metadata.name === `${CURRENT_SET}-w7fzp`;
    const upgrading = on("KubeadmControlPlane", (plane) =>
      withStatus(plane, { version: "v1.35.2", versions: [{ version: "v1.35.2", replicas: 1 }] }),
    );
    const beforeItsOwn = (...changes: readonly Change[]) =>
      holdsIn("topology-states", OF_OLDER_SET, { changes, without }).filter((line) => line.includes("new one"));

    expect(beforeItsOwn()).toEqual([]);
    expect(beforeItsOwn(upgrading)).toEqual(["The control plane is upgrading: the new one can wait until it is done."]);
    // Under OnDelete the number goes to the current one at once.
    expect(
      linesOf(
        "rollout-states",
        ON_DELETE,
        on(
          "MachineSet",
          (set) => withStatus(withSpec(set, { replicas: 1 }), { availableReplicas: 0 }),
          "freelens-capi-rollout-states-on-delete-9tgkt",
        ),
      ),
    ).toEqual([]);
    // Nor of the MachineSet that makes its own, at the same moment of its rollout.
    expect(linesOf("rolling-out", "freelens-capi-rolling-out-md-0-t96dp-xkg62-kkdsc")).toEqual([]);
  });

  it("is an upgrade that its KubeadmControlPlane waits for, while it is to make a new one (F6)", () => {
    const WAITS = "Its control plane waits for its upgrade to v1.38.0: no new one is made until that begins.";
    const asked = on("Cluster", (cluster) =>
      withSpec(cluster, { topology: { ...fieldsOf(cluster.spec?.topology), version: "v1.38.0" } }),
    );
    const holdsWith = (...changes: readonly Change[]) =>
      holdsIn(REMEDIATING, `${PLANE}-v5j8k`, { changes: [asked, ...changes] });
    const past = on("KubeadmControlPlane", replicas(1));

    expect(holdsWith()).toEqual([DRAIN_NO_LIMIT, WAITS]);
    expect(holdsWith(on("KubeadmControlPlane", (plane) => withSpec(plane, { version: "v1.38.0" })))).toEqual([
      DRAIN_NO_LIMIT,
    ]);
    expect(holdsWith(past, on("KubeadmControlPlane", rollingOut("False")))).toEqual([DRAIN_NO_LIMIT]);
    // Each step of a rollout waits as the new one does.
    expect(holdsWith(past, on("KubeadmControlPlane", rollingOut("True")))).toEqual([DRAIN_NO_LIMIT, WAITS]);
    // The first Machine of a control plane, made with no check, is made again with none.
    expect(holdsIn("provisioning", "freelens-capi-provisioning-5cqww-6fcc7", { changes: [asked] })).toEqual([]);
  });

  it("is another member that is not healthy, or not known to be, for a KubeadmControlPlane that makes one (F12)", () => {
    const [NAME, OTHER, THIRD] = ["v5j8k", "c4w7d", "f2n9s"].map((suffix) => `${PLANE}-${suffix}`);
    const holdsWith = (...changes: readonly Change[]) => holdsIn(REMEDIATING, NAME, { changes });
    const noNode = on("Machine", (machine) => withStatus(machine, { nodeRef: undefined }), OTHER);
    const pods = ["APIServerPodHealthy", "ControllerManagerPodHealthy", "SchedulerPodHealthy", "EtcdPodHealthy"];

    expect(holdsWith()).toEqual([DRAIN_NO_LIMIT]);
    for (const type of pods) {
      for (const status of ["False", "Unknown"]) {
        expect(holdsWith(member("f2n9s", type, status)), `${type} ${status}`).toEqual([
          DRAIN_NO_LIMIT,
          onceHealthy(THIRD),
        ]);
      }
      expect(holdsWith(on("Machine", (machine) => withoutCondition(machine, type), THIRD)), type).toEqual([
        DRAIN_NO_LIMIT,
        onceHealthy(THIRD),
      ]);
    }
    expect(holdsWith(member("f2n9s", "SchedulerPodHealthy", "False"), noNode)).toContain(
      onceHealthy(`${OTHER} and ${THIRD}`),
    );
    // Its own conditions count for nothing, nor does etcd where the control plane does not manage it.
    expect(holdsWith(member("v5j8k", "SchedulerPodHealthy", "False"))).toEqual([DRAIN_NO_LIMIT]);
    expect(
      holdsWith(
        on("Machine", (machine) => withSpec(machine, { readinessGates: [] })),
        member("f2n9s", "EtcdPodHealthy", "False"),
      ),
    ).toEqual([DRAIN_NO_LIMIT]);
    // Not where it makes none.
    expect(
      holdsWith(
        member("f2n9s", "SchedulerPodHealthy", "False"),
        on("KubeadmControlPlane", replicas(1)),
        on("KubeadmControlPlane", rollingOut("False")),
      ),
    ).toEqual([DRAIN_NO_LIMIT]);
  });

  it("has nothing on the new one of a MachineSet that makes none, or of which it is not known", () => {
    const upgrading = "freelens-capi-kamaji-upgrading-md-0-s75j7-bv944";
    const surplus = on("MachineSet", (set) => withSpec(set, { replicas: 0 }));
    const none = [
      { changes: [on("MachineSet", pausedAlone), surplus] },
      { changes: [on("MachineSet", pausedAlone), on("MachineSet", going)] },
      { changes: [on("MachineSet", pausedAlone)], refreshes: { machines: REFUSED } },
    ];

    expect(holdsIn("kamaji-upgrading", upgrading, { changes: none[0].changes.slice(0, 1) })).toEqual([
      DRAIN_NO_LIMIT,
      "Its MachineSet is paused: no new one is made until the pause ends.",
      "The control plane is upgrading: the new one can wait until it is done.",
    ]);
    for (const setup of none) {
      const holds = holdsIn("kamaji-upgrading", upgrading, setup);

      expect(holds.filter((line) => line.includes("new one"))).toEqual([]);
    }
  });

  it("says each that holds in the order of the table", () => {
    const facts: MachineFacts = {
      node: { state: "drained", limitSeconds: 600 },
      volumes: { limitSeconds: undefined },
      successor: { state: "machine-set" },
      etcdMember: false,
      unreachable: true,
      needsCluster: false,
      hooks: ["a"],
      paused: "machine-set",
      othersGoing: "MachineSet",
      rolloutWaits: true,
      controlPlane: "upgrading",
      othersNotHealthy: ["b"],
      removal: { answer: "components", proven: false, notHealthy: ["b", "c"], notKnown: ["c"] },
    };

    expect(deletionHoldsOf(facts, duration)).toEqual([
      DRAIN_LIMIT,
      VOLUMES_NO_LIMIT,
      UNREACHABLE,
      "It waits until somebody takes off: a.",
      "Its MachineSet is paused: no new one is made until the pause ends.",
      OTHERS_GOING,
      NOT_AVAILABLE,
      "The control plane is upgrading: the new one can wait until it is done.",
      onceHealthy("b"),
      "Its control plane may refuse to let it go, with its Pods already moved: whether c is healthy is not known.",
    ]);
    expect(
      deletionHoldsOf(
        { ...facts, removal: { answer: "components", proven: false, notHealthy: ["b", "c"], notKnown: ["b", "c"] } },
        duration,
      ),
    ).toContain(
      "Its control plane may refuse to let it go, with its Pods already moved: whether b and c are healthy is not known.",
    );
  });
});

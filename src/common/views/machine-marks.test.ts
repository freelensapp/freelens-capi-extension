/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { at, withCondition, withMetadata, withSpec, withStatus } from "../../../test/status-objects";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import { StatusMemo } from "./context";
import { deletionPlanOf, machineActionsOf, machineIn } from "./machine-actions";
import { markActionsOf, markLabelOf, markPlanOf, marksWithout, withSaferWay } from "./machine-marks";
import { fieldsOf } from "./objects";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { MachineMark } from "../status/index";
import type { ContextIndex } from "./context";
import type { MachineActions } from "./machine-actions";
import type { MachineMarkActions, MarkAsk, MarkPlan } from "./machine-marks";

// What the three marks offer, write and say on a Machine (SPEC-0021, U2, U3: P2 to P4, P6; "The menu", "What is written",
// "When an action is off", "The marks"), from the Machines of the fixtures of SPEC-0002, each case with what it changes in
// them. The words are written here as the spec has them.

const FIRST = "cluster.x-k8s.io/delete-machine";
const REMEDIATE = "cluster.x-k8s.io/remediate-machine";
const SKIP = "cluster.x-k8s.io/skip-remediation";
const PAUSED = "cluster.x-k8s.io/paused";

// A worker of a MachineDeployment, watched by one check, and one of three members of a control plane.
const HEALTHY = "healthy";
const WORKER = "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg";
const WORKER_CHECK = "freelens-capi-healthy-md-0-m9x7h";
const REMEDIATING = "control-plane-remediating";
const PLANE = "freelens-capi-control-plane-remediating-r8m2q";
const MEMBER = `${PLANE}-v5j8k`;
const CHECKED = "health-check-states";
const checkedWorker = (suffix: string) => `freelens-capi-health-check-states-workers-${suffix}`;
const REFUSED = { refused: true, message: "it is forbidden" };

const DELETING = "It is already being deleted.";
const LOADING = "Still loading what this rests on.";
const SKIPPED = "Remediation is skipped for this Machine. Stop skipping it first.";
const NOT_READ = "The health checks were not read, so who would act on it is not known.";
const NO_CHECK = "No health check watches this Machine, so nothing would act on it.";
const NO_OWNER = "Nothing owns this Machine, so nothing remediates it.";
const ONLY = "It is the only Machine of its control plane, which cannot replace it.";
const REPLACED = "Its MachineDeployment is replacing it already, or will when its rollouts are resumed.";
const ON_DELETE =
  "Its MachineSet is not the current one, and remediates none. The strategy of its MachineDeployment is OnDelete: a Machine is replaced only when somebody deletes it.";
const ETCD = `Its control plane would refuse: etcd, the database of the control plane, would have 1 healthy of 2 members, and needs 2. Not healthy: ${MEMBER}.`;
const GONE = "The Machine is not there any more.";

const DRAINED = "Its Pods are moved to other Nodes. Then its Node and its machine go away.";
const DRAIN_NO_LIMIT = "Moving the Pods has no limit of time: one that may not be moved holds it.";
const NOT_READY = "From then on it counts as not ready and not available, until it is deleted or you withdraw this.";
const BEHIND = "It can wait behind other remediations: the details say so.";
const WITHDRAW = "Until the deletion begins you can withdraw it. After that it cannot be stopped.";
const MEMBER_CHECKED =
  "Its control plane checks that it can do without it. If it cannot, nothing is deleted, and the details say why.";
const SAFER =
  "Force remediation is safer here: the control plane checks its etcd before the Pods are moved, not after.";
const LEFT_OUT =
  "Its health checks leave it out: it is not replaced when it turns unhealthy. It can still go by a scale down, a rollout or a deletion.";
const OWNER_GOING = "Its KubeadmControlPlane is being deleted, and all its Machines with it.";
const MAY_BE_REMOVING =
  "Whether its control plane is removing Machines now is not known: if it is, its next step can delete this one, up to date or not.";
const NOTHING_WATCHES = "No health check watches it now, so taking the mark off changes nothing until one does.";
const REMOVING = "Its control plane is removing Machines now: its next step can delete this one, up to date or not.";
const asWithDelete = (check: string, kind: string) =>
  `The health check ${check} declares it unhealthy, and its ${kind} deletes it, as with Delete.`;
const andMade = (check: string, kind: string) =>
  `The health check ${check} declares it unhealthy, and its ${kind} deletes it, as with Delete: its Pods are moved first, and a new one is made.`;
const asksExternal = (check: string) =>
  `The health check ${check} asks an external controller to repair it, in its own way.`;
const tooMany = (check: string) =>
  `With this one too many Machines are unhealthy: ${check} then starts no remediation at all, this one included, until fewer are.`;
const heldBack = (check: string, why: string) => `The health check ${check} is held back. ${why}.`;

type Change = (object: KubeObject) => KubeObject;

interface Setup extends SourceOptions {
  readonly changes?: readonly Change[];
  readonly without?: (object: KubeObject) => boolean;
}

const duration = (milliseconds: number) => `<${milliseconds}>`;

function indexOf(state: string, { changes = [], without, ...options }: Setup = {}): ContextIndex {
  const objects = fixtureSet(state)
    .filter((object) => !without?.(object))
    // A uid that the case knows, which the fixtures leave out.
    .map((object) => withMetadata(object, { uid: `${object.kind}/${object.metadata.name}` }))
    .map((object) => changes.reduce((changed, change) => change(changed), object));

  return sourceOf(hostObjects(objects), options).index();
}

function bothIn(index: ContextIndex, name: string): { actions: MachineActions; marks: MachineMarkActions } {
  const found = machineIn(index, index.objects.machines.items[0].metadata.namespace ?? "", name);

  if (found.state !== "found") throw new Error(`${name} is ${found.state}`);

  const memo = new StatusMemo();
  const actions = machineActionsOf(index, found.machine, CAPTURE, memo);

  return { actions, marks: markActionsOf(actions, index, found.machine, CAPTURE, memo) };
}

const marksIn = (state: string, name: string, setup: Setup = {}) => bothIn(indexOf(state, setup), name).marks;
const itemIn = (state: string, name: string, mark: MachineMark, setup: Setup = {}) => {
  const item = marksIn(state, name, setup).items.find((each) => each.mark === mark);

  if (item === undefined) throw new Error(`No item ${mark}`);
  return item;
};
const whyIn = (state: string, name: string, mark: MachineMark, setup: Setup = {}) => {
  const { offer } = itemIn(state, name, mark, setup);

  return offer.state === "off" ? offer.why : offer.state;
};
const planIn = (state: string, name: string, ask: MarkAsk, setup: Setup = {}): MarkPlan => {
  const marks = marksIn(state, name, setup);

  return markPlanOf(marks, ask, marks.target, duration);
};
const force = (state: string, name: string, setup: Setup = {}) =>
  planIn(state, name, { mark: "remediate", set: true }, setup);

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
  withCondition(annotated(PAUSED)(object), "Paused", { status: "True", reason: "Paused" });
const controlledBy =
  (apiVersion: string, kind: string): Change =>
  (object) =>
    withMetadata(object, { ownerReferences: [{ apiVersion, kind, name: "owner", controller: true }] });
const ofPool = controlledBy("cluster.x-k8s.io/v1beta2", "MachinePool");
const ofOther = controlledBy("controlplane.cluster.x-k8s.io/v1alpha1", "OtherControlPlane");
const ofNobody: Change = (machine) => withMetadata(machine, { ownerReferences: [] });
const old = on("MachineSet", (set) =>
  withMetadata(set, {
    annotations: { ...set.metadata.annotations, "machinedeployment.clusters.x-k8s.io/revision": "0" },
  }),
);
const onDelete = on("MachineDeployment", (deployment) =>
  withSpec(deployment, { rollout: { strategy: { type: "OnDelete" } } }),
);
const externally = on("MachineHealthCheck", (check) =>
  withSpec(check, {
    remediation: { templateRef: { apiVersion: "example.com/v1", kind: "ExampleRemediationTemplate", name: "some" } },
  }),
);
const uninitialized = on("KubeadmControlPlane", (plane) =>
  withStatus(plane, { initialization: { controlPlaneInitialized: false } }),
);
// The topology asks for a version that no control plane of the fixtures has.
const asksForMore = on("Cluster", (cluster) =>
  withSpec(cluster, { topology: { ...fieldsOf(cluster.spec?.topology), version: "v1.38.0" } }),
);
const member = (suffix: string, type: string, status: string): Change =>
  on("Machine", (machine) => withCondition(machine, type, { status }), `${PLANE}-${suffix}`);
// A member that is not healthy as long as the case needs its control plane to be at rest.
const atRest = on("KubeadmControlPlane", (plane) =>
  withCondition(
    withCondition(withCondition(plane, "Remediating", { status: "False" }), "ScalingDown", { status: "False" }),
    "RollingOut",
    { status: "False" },
  ),
);
// etcd is not managed: no Machine has a readiness gate of it.
const externalEtcd: readonly Change[] = [
  on("Machine", (machine) => withSpec(machine, { readinessGates: undefined })),
  on("KubeadmControlPlane", (plane) => withSpec(plane, { machineTemplate: undefined })),
];
const replicas =
  (count: number): Change =>
  (object) =>
    withSpec(object, { replicas: count });
const notOf =
  (...names: readonly string[]) =>
  ({ kind, metadata }: KubeObject) =>
    kind === "Machine" && names.includes(metadata.name);

describe("the items of the menu (P2)", () => {
  it("are three, in their order, each with the words that set or take off its mark", () => {
    const marks = marksIn(HEALTHY, WORKER);
    const every = marksIn(HEALTHY, WORKER, { changes: [on("Machine", annotated(FIRST, REMEDIATE, SKIP), WORKER)] });

    expect(marks.items.map(({ mark, value, label }) => [mark, value, label])).toEqual([
      ["first", null, "Mark to go first"],
      ["remediate", null, "Force remediation"],
      ["skip", null, "Skip remediation"],
    ]);
    expect(every.items.map(({ mark, value, label }) => [mark, value, label])).toEqual([
      ["first", "true", "Unmark as first to go"],
      ["remediate", "true", "Withdraw the remediation"],
      ["skip", "true", "Stop skipping remediation"],
    ]);
    expect(markLabelOf({ mark: "skip", set: false })).toBe("Stop skipping remediation");
  });

  it("take a mark for set whatever its value, the empty one and false too", () => {
    for (const value of ["", "false"]) {
      const marked = on("Machine", (machine) => withMetadata(machine, { annotations: { [SKIP]: value } }), WORKER);

      expect(itemIn(HEALTHY, WORKER, "skip", { changes: [marked] })).toMatchObject({
        value,
        label: "Stop skipping remediation",
      });
    }
  });

  it("name the object and the target of the actions of the Machine", () => {
    const { actions, marks } = bothIn(indexOf(HEALTHY), WORKER);

    expect(marks.object).toBe(actions.object);
    expect(marks.target).toBe(actions.target);
    expect(marks.facts.deletion).toBe(actions.facts);
  });

  it("know a Machine with no annotations at all, which an empty map is not", () => {
    const annotations = (value: unknown) => ({
      changes: [on("Machine", (machine) => withMetadata(machine, { annotations: value }), WORKER)],
    });

    expect(marksIn(HEALTHY, WORKER).bare).toBe(true);
    expect(marksIn(HEALTHY, WORKER, annotations(null)).bare).toBe(true);
    expect(marksIn(HEALTHY, WORKER, annotations({})).bare).toBe(false);
    expect(marksIn(REMEDIATING, MEMBER).bare).toBe(false);
  });
});

describe("the owner of a Machine", () => {
  const ownerIn = (state: string, name: string, setup: Setup = {}) => marksIn(state, name, setup).facts.owner;
  const set = { state: "machine-set", kind: "MachineSet" };

  it("is its MachineSet, the current one of its MachineDeployment or not", () => {
    expect(ownerIn(HEALTHY, WORKER)).toEqual({ ...set, inDeployment: true, current: true });
    expect(ownerIn(HEALTHY, WORKER, { changes: [old] })).toEqual({ ...set, inDeployment: true, current: false });
    expect(ownerIn(CHECKED, checkedWorker("bk4zt"))).toEqual({ ...set, inDeployment: false, current: true });
    // Whose strategy is said of one that is not the current one alone.
    expect(ownerIn(HEALTHY, WORKER, { changes: [onDelete] })).toEqual({ ...set, inDeployment: true, current: true });
    expect(ownerIn(HEALTHY, WORKER, { changes: [old, onDelete] })).toEqual({
      ...set,
      inDeployment: true,
      current: false,
      onDelete: true,
    });
  });

  it("is a MachineSet that is not known to be current while it or its MachineDeployment is not read", () => {
    for (const kind of ["machineSets", "machineDeployments"] as const) {
      expect(ownerIn(HEALTHY, WORKER, { refreshes: { [kind]: REFUSED } }), kind).toEqual({
        ...set,
        inDeployment: true,
        current: undefined,
      });
    }
    // With no MachineSet read, the label of a MachineDeployment is what tells one that is alone.
    expect(ownerIn(CHECKED, checkedWorker("bk4zt"), { refreshes: { machineSets: REFUSED } })).toEqual({
      ...set,
      inDeployment: false,
      current: true,
    });
  });

  it("is a KubeadmControlPlane, removing Machines while it is Upgrading, Rolling out or Scaling down", () => {
    const plane = { state: "kubeadm-control-plane", kind: "KubeadmControlPlane", only: false, checks: "etcd" };
    const upgrading = on("KubeadmControlPlane", (each) => withSpec(each, { version: "v1.99.0" }));
    const doing = (type: string) =>
      on("KubeadmControlPlane", (each) => withCondition(each, type, { status: "True", message: "" }));

    expect(ownerIn(REMEDIATING, MEMBER, { changes: [atRest] })).toEqual({ ...plane, removing: false });
    expect(ownerIn(REMEDIATING, MEMBER, { changes: [atRest, upgrading] })).toEqual({ ...plane, removing: true });
    expect(ownerIn(REMEDIATING, MEMBER, { changes: [atRest, doing("RollingOut")] })).toEqual({
      ...plane,
      removing: true,
    });
    expect(ownerIn(REMEDIATING, MEMBER, { changes: [atRest, doing("ScalingDown")] })).toEqual({
      ...plane,
      removing: true,
    });
    // What was not read, or does not tell, is not "no".
    for (const setup of [
      { refreshes: { kubeadmControlPlanes: REFUSED } },
      { pending: ["kubeadmControlPlanes"] },
    ] as const) {
      expect(ownerIn(REMEDIATING, MEMBER, { changes: [atRest], ...setup })).toEqual({
        ...plane,
        removing: undefined,
        checks: undefined,
      });
    }

    const untold = on("KubeadmControlPlane", (each) => ({ ...each, status: undefined }));

    expect(ownerIn(REMEDIATING, MEMBER, { changes: [untold] })).toMatchObject({ removing: undefined });
  });

  it("checks etcd before a remediation only once it is initialized, and only when it manages it", () => {
    expect(ownerIn(REMEDIATING, MEMBER)).toMatchObject({ checks: "etcd" });
    expect(ownerIn(REMEDIATING, MEMBER, { changes: externalEtcd })).toMatchObject({ checks: "components" });
    expect(ownerIn(REMEDIATING, MEMBER, { changes: [uninitialized] })).toMatchObject({ checks: "nothing" });
  });

  it("is of a kind of its own for a MachinePool and for another control plane, and nobody without a controller", () => {
    const by = (change: Change) => ownerIn(HEALTHY, WORKER, { changes: [on("Machine", change, WORKER)] });

    expect(by(ofPool)).toEqual({ state: "machine-pool", kind: "MachinePool" });
    expect(by(ofOther)).toEqual({ state: "other-control-plane", kind: "OtherControlPlane" });
    expect(by(ofNobody)).toEqual({ state: "none" });
    expect(
      by((machine) =>
        withMetadata(machine, {
          ownerReferences: [{ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: "some" }],
        }),
      ),
    ).toEqual({ state: "none" });
  });
});

describe("when a mark is off (P4)", () => {
  const marking = (...keys: readonly string[]) => on("Machine", annotated(...keys), WORKER);

  it("is each of the three, set or not, on a Machine that is being deleted, before all else", () => {
    const deleting = on("Machine", going);

    for (const changes of [[deleting], [deleting, marking(FIRST, REMEDIATE, SKIP)]]) {
      for (const pending of [[], ["healthChecks"]] as const) {
        const { items } = marksIn(HEALTHY, WORKER, { changes, pending });

        expect(items.map(({ offer }) => offer)).toEqual(
          Array.from({ length: 3 }, () => ({ state: "off", why: DELETING, deleting: true })),
        );
      }
    }
  });

  it("is none of the marks that are there for any other reason", () => {
    const without = ({ kind }: KubeObject) => kind === "MachineHealthCheck";
    const nobody = on("Machine", ofNobody, WORKER);

    expect(
      marksIn(HEALTHY, WORKER, { without, changes: [nobody, marking(FIRST, REMEDIATE, SKIP)] }).items.map(
        ({ offer }) => offer.state,
      ),
    ).toEqual(["offered", "offered", "offered"]);
  });

  it("is Mark to go first where nothing scales the Machine, and nowhere else", () => {
    const by = (change: Change) =>
      whyIn(HEALTHY, WORKER, "first", { changes: [on("Machine", change, WORKER)], pending: ["machineSets"] });

    expect(by(ofNobody)).toBe("Nothing scales it down.");
    expect(by(ofPool)).toBe("offered");
    expect(by(ofOther)).toBe("offered");
    expect(whyIn(HEALTHY, WORKER, "first", { pending: ["healthChecks", "clusters"] })).toBe("offered");
  });

  it("is Mark to go first while its KubeadmControlPlane is loading, and not once it could not be read", () => {
    const first = (setup: Setup) => whyIn(REMEDIATING, MEMBER, "first", setup);

    expect(first({ pending: ["kubeadmControlPlanes"] })).toBe(LOADING);
    expect(first({ pending: ["healthChecks"] })).toBe("offered");
    expect(first({ refreshes: { kubeadmControlPlanes: REFUSED } })).toBe("offered");
    expect(
      planIn(REMEDIATING, MEMBER, { mark: "first", set: true }, { pending: ["kubeadmControlPlanes"] }),
    ).toMatchObject({ problem: LOADING, then: [], typedName: MEMBER });
  });

  it("is Mark to go first and Force remediation while the owner is being deleted", () => {
    const changes = [on("KubeadmControlPlane", going)];

    expect(whyIn(REMEDIATING, MEMBER, "first", { changes })).toBe(OWNER_GOING);
    expect(whyIn(REMEDIATING, MEMBER, "remediate", { changes })).toBe(OWNER_GOING);
    expect(whyIn(REMEDIATING, MEMBER, "skip", { changes })).toBe("offered");
    expect(whyIn(HEALTHY, WORKER, "remediate", { changes: [on("MachineSet", going)] })).toBe(
      "Its MachineSet is being deleted, and all its Machines with it.",
    );
    // An external controller is asked all the same.
    expect(whyIn(REMEDIATING, MEMBER, "remediate", { changes: [...changes, externally] })).toBe("offered");
  });

  it("is never Skip remediation", () => {
    for (const pending of ["healthChecks", "clusters", "machineSets"] as const) {
      expect(whyIn(HEALTHY, WORKER, "skip", { pending: [pending] })).toBe("offered");
    }
    expect(whyIn("kamaji-healthy", "freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss", "skip")).toBe("offered");
  });

  describe("Force remediation", () => {
    const why = (setup: Setup = {}, state = HEALTHY, name = WORKER) => whyIn(state, name, "remediate", setup);

    it("waits for its Cluster, its Machines, its owner and the health checks, skipped or not", () => {
      const kinds = ["clusters", "machineSets", "machineDeployments", "healthChecks"] as const;

      expect(why()).toBe("offered");
      for (const kind of kinds) {
        expect(why({ pending: [kind] }), kind).toBe(LOADING);
        expect(why({ pending: [kind], changes: [marking(SKIP)] }), kind).toBe(LOADING);
      }
      // Of a member, what is left of its control plane.
      expect(why({ pending: ["kubeadmControlPlanes"] }, REMEDIATING, MEMBER)).toBe(LOADING);
      expect(why({ pending: ["machinePools"], changes: [on("Machine", ofPool, WORKER)] })).toBe(LOADING);
      // What it does not rest on.
      expect(why({ pending: ["machinePools", "kubeadmControlPlanes"] })).toBe("offered");
      expect(why({ pending: ["machineSets", "machineDeployments"] }, REMEDIATING, MEMBER)).toBe("offered");
      expect(why({ pending: ["machineDeployments"] }, CHECKED, checkedWorker("bk4zt"))).toBe("offered");
    });

    it("does not wait for a control plane of a kind that no view reads", () => {
      expect(why({ changes: [on("Machine", ofOther, WORKER)] })).toBe(
        "Its OtherControlPlane does not remediate its Machines.",
      );
    });

    it("is off while remediation is skipped, before the health checks that were not read or are none", () => {
      expect(why({ changes: [marking(SKIP)] })).toBe(SKIPPED);
      expect(why({ changes: [marking(SKIP)], refreshes: { healthChecks: REFUSED } })).toBe(SKIPPED);
      expect(why({ changes: [marking(SKIP)], without: ({ kind }) => kind === "MachineHealthCheck" })).toBe(SKIPPED);
    });

    it("is off with health checks that were not read, before the reasons of its owner", () => {
      expect(why({ refreshes: { healthChecks: REFUSED } })).toBe(NOT_READ);
      expect(why({ refreshes: { healthChecks: REFUSED }, changes: [on("Machine", ofNobody, WORKER)] })).toBe(NOT_READ);
    });

    it("is off with no health check that watches it, before the reasons of its owner", () => {
      const without = ({ kind }: KubeObject) => kind === "MachineHealthCheck";

      expect(why({ without })).toBe(NO_CHECK);
      expect(why({ without, changes: [on("Machine", ofNobody, WORKER)] })).toBe(NO_CHECK);
      expect(why({}, "machine-pools", "worker-bpnyd0")).toBe(NO_CHECK);
    });

    it("is offered for a health check that has not counted it yet, or that its pause leaves out", () => {
      const untold = on("MachineHealthCheck", (check) => withStatus(check, { targets: [] }));

      expect(why({ changes: [untold] })).toBe("offered");
      expect(why({ changes: [untold, on("Machine", pausedAlone, WORKER)] })).toBe("offered");
    });

    it("is off by its owner: nobody, a MachinePool, another control plane", () => {
      const by = (change: Change) => why({ changes: [on("Machine", change, WORKER)] });

      expect(by(ofNobody)).toBe(NO_OWNER);
      expect(by(ofPool)).toBe("Its MachinePool does not remediate its Machines.");
      expect(why({}, CHECKED, "freelens-capi-health-check-states-alone")).toBe(NO_OWNER);
    });

    it("is off on the only Machine of a control plane that is initialized", () => {
      const single = "freelens-capi-control-plane-single-k4n7w-p9r2t";

      expect(why({}, "control-plane-single", single)).toBe(ONLY);
      expect(why({ changes: [uninitialized] }, "control-plane-single", single)).toBe("offered");
      // One that is being deleted counts, as its controller counts it.
      expect(
        why(
          { without: notOf(`${PLANE}-c4w7d`), changes: [on("Machine", going, `${PLANE}-f2n9s`)] },
          REMEDIATING,
          MEMBER,
        ),
      ).not.toBe(ONLY);
      expect(why({ without: notOf(`${PLANE}-c4w7d`, `${PLANE}-f2n9s`) }, REMEDIATING, MEMBER)).toBe(ONLY);
    });

    it("is off in a MachineSet that is not the current one, and not while that is not known", () => {
      expect(why({}, "rolling-out", "freelens-capi-rolling-out-md-0-t96dp-xkg62-kkdsc")).toBe(REPLACED);
      expect(why({}, "rolling-out", "freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n")).toBe("offered");
      expect(why({ changes: [old] })).toBe(REPLACED);
      expect(why({ changes: [old], refreshes: { machineDeployments: REFUSED } })).toBe("offered");
      // Under OnDelete nothing replaces it by itself.
      expect(why({ changes: [old, onDelete] })).toBe(ON_DELETE);
      expect(why({ changes: [onDelete] })).toBe("offered");
    });

    it("is off where its control plane would refuse, by what is proven alone", () => {
      expect(why({}, REMEDIATING, `${PLANE}-c4w7d`)).toBe(ETCD);
      expect(why({}, REMEDIATING, `${PLANE}-f2n9s`)).toBe(ETCD);
      expect(why({}, REMEDIATING, MEMBER)).toBe("offered");
      expect(
        why(
          { changes: [member("c4w7d", "SchedulerPodHealthy", "False"), member("f2n9s", "EtcdPodHealthy", "False")] },
          REMEDIATING,
          MEMBER,
        ),
      ).toBe(
        `Its control plane would refuse: no other Machine of the control plane is healthy: ${PLANE}-c4w7d and ${PLANE}-f2n9s.`,
      );
      expect(why({ changes: [member("f2n9s", "EtcdMemberHealthy", "Unknown")] }, REMEDIATING, MEMBER)).toBe("offered");
    });

    it("is not off by its owner where a health check asks an external controller", () => {
      for (const change of [on("Machine", ofNobody, WORKER), on("Machine", ofPool, WORKER), old]) {
        expect(why({ changes: [change] })).not.toBe("offered");
        expect(why({ changes: [change, externally] })).toBe("offered");
      }
      expect(why({ changes: [externally] }, REMEDIATING, `${PLANE}-c4w7d`)).toBe("offered");
      expect(
        why({ changes: [externally] }, "control-plane-single", "freelens-capi-control-plane-single-k4n7w-p9r2t"),
      ).toBe("offered");
      // The reasons that are not of its owner stay.
      expect(why({ changes: [externally, marking(SKIP)] })).toBe(SKIPPED);
    });
  });
});

describe("what a mark writes (P3)", () => {
  const { target } = marksIn(HEALTHY, WORKER);
  const write = (mark: MachineMark, set: boolean, setup: Setup = {}) => planIn(HEALTHY, WORKER, { mark, set }, setup);
  const has = (value: string, ...keys: readonly string[]) =>
    on(
      "Machine",
      (machine) => withMetadata(machine, { annotations: Object.fromEntries(keys.map((key) => [key, value])) }),
      WORKER,
    );

  it.each([
    ["first", FIRST],
    ["remediate", REMEDIATE],
    ["skip", SKIP],
  ] as const)("is one annotation for %s, set or taken off", (mark, key) => {
    expect(write(mark, true).writes).toEqual([{ verb: "annotate", target, key, from: null, to: "", bare: true }]);
    expect(write(mark, true, { changes: [has("x", "example.com/other")] }).writes).toEqual([
      { verb: "annotate", target, key, from: null, to: "", bare: false },
    ]);
    expect(write(mark, false, { changes: [has("yes", key)] }).writes).toEqual([
      { verb: "annotate", target, key, from: "yes", to: null, bare: false },
    ]);
  });

  it("is there beside a problem", () => {
    const plan = write("remediate", true, { changes: [on("Machine", going)] });

    expect(plan.problem).toBe(DELETING);
    expect(plan.writes).toHaveLength(1);
    expect(plan).toMatchObject({ then: [], others: [], notUndone: [] });
  });

  it("keeps the verb of the ask when somebody set the mark or took it off meanwhile, with no problem of its own", () => {
    const setByNow = write("first", true, { changes: [has("", FIRST)] });
    const offByNow = write("first", false);

    expect(setByNow.writes).toMatchObject([{ from: "", to: "" }]);
    expect(offByNow.writes).toMatchObject([{ from: null, to: null }]);
    for (const plan of [setByNow, offByNow]) {
      expect(plan.problem).toBeUndefined();
      expect(plan.gone).toBeUndefined();
    }
    // The item is now the reverse of the ask, and its reason is not that of the ask.
    const without = ({ kind }: KubeObject) => kind === "MachineHealthCheck";

    expect(whyIn(HEALTHY, WORKER, "remediate", { without })).toBe(NO_CHECK);
    expect(write("remediate", false, { without }).problem).toBeUndefined();
    expect(write("remediate", true, { without }).problem).toBe(NO_CHECK);
    // A deletion is one for both.
    expect(write("remediate", false, { changes: [on("Machine", going)] }).problem).toBe(DELETING);
  });

  it("is on the uid of the click, and gone for a Machine made again under its name", () => {
    const again = marksIn(HEALTHY, WORKER, {
      changes: [on("Machine", (machine) => withMetadata(machine, { uid: "another" }), WORKER)],
    });
    const plan = markPlanOf(again, { mark: "first", set: true }, target, duration);

    expect(again.target.uid).toBe("another");
    expect(plan).toMatchObject({
      gone: GONE,
      writes: [{ target: { uid: `Machine/${WORKER}` } }],
      then: [],
      others: [],
    });
    expect(plan.problem).toBeUndefined();
  });

  it("is off with what the menu showed last, gone or not read again", () => {
    const shown = marksIn(HEALTHY, WORKER);
    const gone = marksWithout(shown, "gone");
    const unread = marksWithout(shown, "not-read");

    expect(gone).toEqual({
      ...shown,
      items: shown.items.map((item) => ({ ...item, offer: { state: "off", why: GONE, gone: true } })),
    });
    for (const mark of ["first", "remediate", "skip"] as const) {
      const planGone = markPlanOf(gone, { mark, set: true }, target, duration);
      const planUnread = markPlanOf(unread, { mark, set: true }, target, duration);

      expect(planGone.gone).toBe(GONE);
      expect(planGone.problem).toBeUndefined();
      expect(planUnread.problem).toBe("The Machine could not be read again, so what this rests on is not known.");
      expect(planUnread.gone).toBeUndefined();
      expect(planUnread.then).toEqual([]);

      // The reverse of what the item was, too: somebody set the mark while the confirmation was open.
      const reverse = markPlanOf(unread, { mark, set: false }, target, duration);

      expect(reverse).toMatchObject({ problem: planUnread.problem, then: [], others: [] });
    }
  });

  it("is one annotation of every Machine of the fixtures, whatever is offered", () => {
    let offered = 0;

    for (const state of STATES) {
      const index = indexOf(state);

      for (const { metadata } of index.objects.machines.items) {
        const { marks } = bothIn(index, metadata.name);

        for (const { mark, value, offer } of marks.items) {
          const plan = markPlanOf(marks, { mark, set: value === null }, marks.target, duration);

          expect(plan.writes).toHaveLength(1);
          expect(plan.problem === undefined).toBe(offer.state === "offered");
          expect(plan.then.length > 0).toBe(offer.state === "offered");
          if (offer.state === "offered") offered++;
        }
      }
    }
    expect(offered).toBeGreaterThan(200);
  });
});

describe("the confirmation of Mark to go first (P6)", () => {
  const first = (state: string, name: string, setup: Setup = {}) =>
    planIn(state, name, { mark: "first", set: true }, setup);
  const GOES = (kind: string) => `Nothing is deleted now. When its ${kind} scales down, this Machine goes first.`;

  it("is whole, for a worker of a MachineDeployment", () => {
    const { target } = marksIn(HEALTHY, WORKER);

    expect(first(HEALTHY, WORKER)).toEqual({
      writes: [{ verb: "annotate", target, key: FIRST, from: null, to: "", bare: true }],
      then: [GOES("MachineSet")],
      othersTitle: "What can hold it",
      others: ["Its MachineDeployment can take a Machine of an older MachineSet before it."],
      notUndone: [],
      confirm: "Mark to go first",
      accepted: `Machine ${WORKER} is marked to go first.`,
      acceptedLate: `Machine ${WORKER} is marked to go first.`,
    });
  });

  it("says nothing of a MachineDeployment for a MachineSet that is alone", () => {
    expect(first(CHECKED, checkedWorker("bk4zt"))).toMatchObject({ then: [GOES("MachineSet")], others: [] });
  });

  it("says that a MachinePool or another control plane may follow it", () => {
    const by = (change: Change) => first(HEALTHY, WORKER, { changes: [on("Machine", change, WORKER)] });

    expect(by(ofPool)).toMatchObject({ then: ["Its MachinePool may follow the mark, and need not."], others: [] });
    expect(by(ofOther).then).toEqual(["Its OtherControlPlane may follow the mark, and need not."]);
  });

  it("asks for the name while its control plane removes Machines, and says that in place of the rest", () => {
    const now = first(REMEDIATING, MEMBER);
    const rest = first(REMEDIATING, MEMBER, { changes: [atRest] });

    expect(now).toMatchObject({ then: [REMOVING], others: [], typedName: MEMBER });
    expect(rest).toMatchObject({ then: [GOES("KubeadmControlPlane")], others: ["A rollout takes it first too."] });
    expect(rest).not.toHaveProperty("typedName");
    // Nor is it said to be at rest while its control plane was not read.
    expect(
      first(REMEDIATING, MEMBER, { changes: [atRest], refreshes: { kubeadmControlPlanes: REFUSED } }),
    ).toMatchObject({ then: [MAY_BE_REMOVING], others: [], typedName: MEMBER });
    // To take it off asks for no name.
    expect(planIn(REMEDIATING, MEMBER, { mark: "first", set: false })).not.toHaveProperty("typedName");
  });
});

describe("the confirmation of Force remediation (P6)", () => {
  it("is whole, for a worker that is drained and replaced", () => {
    const { target } = marksIn(HEALTHY, WORKER);

    expect(force(HEALTHY, WORKER)).toEqual({
      writes: [{ verb: "annotate", target, key: REMEDIATE, from: null, to: "", bare: true }],
      then: [andMade(WORKER_CHECK, "MachineSet"), NOT_READY],
      othersTitle: "What can hold it",
      others: [BEHIND, DRAIN_NO_LIMIT],
      notUndone: [WITHDRAW],
      typedName: WORKER,
      confirm: "Force remediation",
      accepted: `Asked to remediate Machine ${WORKER}. Its details show how far it is.`,
      acceptedLate: `Machine ${WORKER} is marked to be remediated.`,
    });
  });

  it("says first what its control plane checks, for a member of one", () => {
    expect(force(REMEDIATING, MEMBER)).toMatchObject({
      then: [MEMBER_CHECKED, andMade(PLANE, "KubeadmControlPlane"), NOT_READY],
      others: [BEHIND, DRAIN_NO_LIMIT],
      typedName: MEMBER,
    });
  });

  it("says that a new one is made only where the Pods are moved and one is made", () => {
    const worker = (...changes: readonly Change[]) => force(HEALTHY, WORKER, { changes }).then;
    const noNode = on("Machine", (machine) => withStatus(machine, { nodeRef: undefined }), WORKER);
    const undrained = on("Machine", annotated("machine.cluster.x-k8s.io/exclude-node-draining"), WORKER);
    const DELETED = asWithDelete(WORKER_CHECK, "MachineSet");
    const NEW = "Once it is gone, its MachineSet makes a new one.";

    // A MachineSet that has more than it wants.
    expect(worker(on("MachineSet", replicas(1)))).toEqual([
      DELETED,
      DRAINED,
      "No new one is made: its MachineSet has more Machines than it wants.",
      NOT_READY,
    ]);
    expect(worker(noNode)).toEqual([DELETED, "Its machine goes away.", NEW, NOT_READY]);
    expect(worker(undrained)).toEqual([
      DELETED,
      "Its Pods are not moved first: it is marked not to be drained. Its Node and its machine go away.",
      NEW,
      NOT_READY,
    ]);
    expect(force(HEALTHY, WORKER, { refreshes: { machineSets: REFUSED } }).then).toEqual([
      DELETED,
      DRAINED,
      "Its MachineSet was not read, so whether a new one is made is not known.",
      NOT_READY,
    ]);
    // The one that stays of a scale down is made again, once the one that it took is gone too.
    const staying = "freelens-capi-scaling-down-md-0-97cl7-8p6v4-p7958";

    expect(force("scaling-down", staying).then[0]).toBe(andMade("freelens-capi-scaling-down-md-0-97cl7", "MachineSet"));
    expect(force("scaling-down", staying).others).toContain(
      "Other Machines of its MachineSet are being deleted already: the new one can wait until they are gone too.",
    );
  });

  it("says that a control plane past its number can still make a new one", () => {
    const { then, others } = force("upgrading", "freelens-capi-upgrading-52g8b-xr8w4");

    expect(then).toEqual([
      MEMBER_CHECKED,
      asWithDelete("freelens-capi-upgrading-52g8b", "KubeadmControlPlane"),
      DRAINED,
      "Its etcd member is removed.",
      "Its control plane is replacing its Machines, and can still make a new one.",
      NOT_READY,
    ]);
    expect(others).toEqual([
      BEHIND,
      DRAIN_NO_LIMIT,
      "Its control plane may refuse to delete it: whether freelens-capi-upgrading-52g8b-2xtlv is healthy is not known.",
    ]);
  });

  it("says which check then remediates none, and which is held back and why", () => {
    expect(force(CHECKED, checkedWorker("bk4zt"))).toMatchObject({
      then: [andMade("at-the-bound", "MachineSet"), NOT_READY],
      others: [BEHIND, tooMany("at-the-bound"), heldBack("own-pause", "The check is paused"), DRAIN_NO_LIMIT],
    });
    // One that is not healthy counts already.
    expect(force(CHECKED, checkedWorker("c7fpx")).others).not.toContain(tooMany("at-the-bound"));
    // Nor is there one too many with one that is left, or with a bound that nothing reaches.
    const left = on("MachineHealthCheck", (check) => withStatus(check, { remediationsAllowed: 1 }), "at-the-bound");

    expect(force(CHECKED, checkedWorker("bk4zt"), { changes: [left] }).others).not.toContain(tooMany("at-the-bound"));
    // One that no pass counted yet is not said to be one too many.
    const uncounted = on(
      "MachineHealthCheck",
      (check) => withStatus(check, { targets: [checkedWorker("c7fpx"), checkedWorker("g5rnd")] }),
      "at-the-bound",
    );

    expect(force(CHECKED, checkedWorker("bk4zt"), { changes: [uncounted] }).others).not.toContain(
      tooMany("at-the-bound"),
    );
    expect(force(CHECKED, checkedWorker("j2vmc")).others).toEqual([
      BEHIND,
      heldBack("above-the-limit", "3 of 4 targets are not healthy, above the limit"),
      DRAIN_NO_LIMIT,
    ]);
  });

  it("has a line for the owner and one for an external controller, where both are asked", () => {
    expect(force(CHECKED, checkedWorker("c7fpx")).then).toEqual([
      andMade("at-the-bound", "MachineSet"),
      asksExternal("external"),
      NOT_READY,
    ]);
    expect(force(CHECKED, checkedWorker("q3cyr"))).toMatchObject({
      then: [
        asWithDelete("range-reversed", "MachineSet"),
        "Its machine goes away.",
        "Once it is gone, its MachineSet makes a new one.",
        asksExternal("external"),
        NOT_READY,
      ],
    });
    expect(force(CHECKED, checkedWorker("q3cyr")).others).toContain(
      heldBack("range-reversed", "The range ends before it begins: remediation never starts"),
    );
  });

  it("says nothing of the owner nor of a deletion where only an external controller is asked", () => {
    expect(force(HEALTHY, WORKER, { changes: [externally] })).toMatchObject({
      then: [asksExternal(WORKER_CHECK), NOT_READY],
      others: [],
    });
    // The pause of the Machine stops that check too.
    expect(force(HEALTHY, WORKER, { changes: [externally, on("Machine", pausedAlone, WORKER)] }).others).toEqual([
      "It is paused, by itself or with its Cluster: nothing moves until the pause ends.",
    ]);
  });

  it("never says that an owner deletes it which remediates none, beside an external controller", () => {
    const name = checkedWorker("c7fpx");
    const by = (change: Change) => force(CHECKED, name, { changes: [on("Machine", change, name)] });

    expect(by(ofPool)).toMatchObject({
      then: ["Its MachinePool does not remediate its Machines.", asksExternal("external"), NOT_READY],
    });
    expect(by(ofNobody).then).toEqual([asksExternal("external"), NOT_READY]);
    for (const change of [ofPool, ofNobody]) {
      expect(by(change).others).not.toContain(BEHIND);
      expect(by(change).others).not.toContain(DRAIN_NO_LIMIT);
    }
  });

  it("has the pause of the Machine as Delete has it, and that of its owner in words of its own", () => {
    const worker = (change: Change) => force(HEALTHY, WORKER, { changes: [change] }).others;

    expect(worker(on("Machine", pausedAlone, WORKER))).toEqual([
      BEHIND,
      DRAIN_NO_LIMIT,
      "It is paused, by itself or with its Cluster: nothing moves until the pause ends.",
    ]);
    expect(worker(on("MachineSet", pausedAlone))).toEqual([
      BEHIND,
      DRAIN_NO_LIMIT,
      "Its MachineSet is paused: it deletes nothing until the pause ends.",
    ]);
    expect(force(REMEDIATING, MEMBER, { changes: [on("KubeadmControlPlane", pausedAlone)] }).others).toEqual([
      BEHIND,
      DRAIN_NO_LIMIT,
      "Its control plane is paused: it deletes nothing until the pause ends.",
    ]);
  });

  it.each<[does: string, state: string, name: string, changes: readonly Change[], line: string]>([
    [
      "waits for its upgrade",
      "topology-hook-blocked",
      "freelens-capi-topology-hook-blocked-md-0-5z68p-lg7kt-9bxlj",
      [],
      "The control plane waits for its upgrade to v1.37.0: its MachineSet can delete nothing until it is done.",
    ],
    [
      "reports no version",
      HEALTHY,
      WORKER,
      [on("KubeadmControlPlane", (plane) => withStatus(plane, { version: undefined, versions: undefined }))],
      "The control plane is provisioning: its MachineSet can delete nothing until it is done.",
    ],
    [
      "is upgrading",
      "upgrading",
      "freelens-capi-upgrading-md-0-82krw-g5cdv-zqqm9",
      [],
      "The control plane is upgrading: its MachineSet can delete nothing until it is done.",
    ],
    [
      "has another version",
      "topology-deferred",
      "freelens-capi-topology-deferred-md-1-h4dxw-z6rqk-s8nlc",
      [],
      "Its MachineSet is at v1.36.4 and the control plane at v1.37.0: it can delete nothing until they are the same.",
    ],
  ])(
    "says that its MachineSet can delete nothing while the control plane %s, a new one made or not",
    (_, state, name, changes, line) => {
      const check = name.split("-").slice(0, -2).join("-");
      const surplus = force(state, name, { changes: [...changes, on("MachineSet", replicas(0))] });

      expect(force(state, name, { changes })).toMatchObject({
        then: [andMade(check, "MachineSet"), NOT_READY],
        others: [BEHIND, DRAIN_NO_LIMIT, line],
      });
      expect(surplus.then).toContain("No new one is made: its MachineSet has more Machines than it wants.");
      expect(surplus.others).toEqual([BEHIND, DRAIN_NO_LIMIT, line]);
      // Whose version it is is not known then.
      expect(force(state, name, { changes, refreshes: { machineSets: REFUSED } }).others).toEqual([
        BEHIND,
        DRAIN_NO_LIMIT,
      ]);
    },
  );

  it("says that a control plane that waits for its upgrade deletes nothing, initialized or not", () => {
    const WAITS = "Its control plane waits for its upgrade to v1.38.0: it deletes nothing until that begins.";

    expect(force(REMEDIATING, MEMBER, { changes: [asksForMore] }).others).toEqual([BEHIND, DRAIN_NO_LIMIT, WAITS]);
    expect(
      force("provisioning", "freelens-capi-provisioning-5cqww-6fcc7", { changes: [asksForMore] }).others,
    ).toContain(WAITS);
  });

  it("has the wait for the volumes as Delete has it", () => {
    const limited = on(
      "Machine",
      (machine) => withSpec(machine, { deletion: { nodeDrainTimeoutSeconds: 600 } }),
      WORKER,
    );

    expect(force(HEALTHY, WORKER, { changes: [limited] }).others).toEqual([
      BEHIND,
      "After <600000> it stops waiting for the Pods.",
      "The volumes of its Node have to be detached first, with no limit of time: a Pod that stays keeps its own.",
    ]);
  });

  // The health check judges nothing before it has a client of that cluster, so no limit is of any use there.
  it("waits for a workload cluster that does not answer with no limit, whatever the waits have", () => {
    const probeFails = on("Cluster", (cluster) => withCondition(cluster, "RemoteConnectionProbe", { status: "False" }));
    const NO_ANSWER = "The workload cluster does not answer: the deletion can wait for as long as that lasts.";
    const deletion = {
      nodeDrainTimeoutSeconds: 10,
      nodeVolumeDetachTimeoutSeconds: 10,
      nodeDeletionTimeoutSeconds: 10,
    };
    const limited = on("Machine", (machine) => withSpec(machine, { deletion }), WORKER);
    const noNode = on("Machine", (machine) => withStatus(machine, { nodeRef: undefined }), WORKER);

    expect(force(HEALTHY, WORKER, { changes: [probeFails, limited] }).others).toEqual([
      BEHIND,
      heldBack(WORKER_CHECK, "The workload cluster cannot be reached: no target is judged"),
      "After <10000> it stops waiting for the Pods.",
      "The volumes of its Node have to be detached first: it waits for <10000> at most.",
      NO_ANSWER,
    ]);
    expect(force(HEALTHY, WORKER, { changes: [probeFails, limited, noNode] }).others.at(-1)).toBe(NO_ANSWER);
  });

  it("says that a member is not known, before any Pod is moved", () => {
    const unknown = (...suffixes: readonly string[]) =>
      force(REMEDIATING, MEMBER, {
        changes: suffixes.map((suffix) => member(suffix, "EtcdMemberHealthy", "Unknown")),
      }).others;

    // Whole: the line of Delete on the same, false here, is not there beside it.
    expect(unknown("f2n9s")).toEqual([
      BEHIND,
      DRAIN_NO_LIMIT,
      `Its control plane may refuse to delete it: whether ${PLANE}-f2n9s is healthy is not known.`,
    ]);
    expect(unknown("c4w7d", "f2n9s")).toEqual([
      BEHIND,
      DRAIN_NO_LIMIT,
      `Its control plane may refuse to delete it: whether ${PLANE}-c4w7d and ${PLANE}-f2n9s are healthy is not known.`,
    ]);
  });

  it("does not say that a control plane checks anything while it is not initialized", () => {
    expect(force(REMEDIATING, MEMBER).then[0]).toBe(MEMBER_CHECKED);
    expect(force(REMEDIATING, MEMBER, { changes: externalEtcd }).then[0]).toBe(MEMBER_CHECKED);
    expect(force(REMEDIATING, MEMBER, { changes: [uninitialized] }).then).not.toContain(MEMBER_CHECKED);
  });
});

describe("the confirmation of Skip remediation and of each mark to take off (P6)", () => {
  const ON = { mark: "skip", set: true } as const;
  const marked = (key: string, name: string, manager?: string) =>
    on(
      "Machine",
      (machine) =>
        withMetadata(annotated(key)(machine), {
          managedFields:
            manager === undefined
              ? []
              : [
                  {
                    manager,
                    operation: "Update",
                    time: at(-60),
                    fieldsV1: { "f:metadata": { "f:annotations": { [`f:${key}`]: {} } } },
                  },
                ],
        }),
      name,
    );

  it("says what Skip leaves out, or that no check watches the Machine now", () => {
    const later = "No health check watches it now. The mark counts if one does later.";
    const without = ({ kind }: KubeObject) => kind === "MachineHealthCheck";

    expect(planIn(HEALTHY, WORKER, ON)).toMatchObject({
      then: [LEFT_OUT],
      others: [],
      notUndone: [],
      confirm: "Skip remediation",
      accepted: `Remediation is skipped for Machine ${WORKER}.`,
      acceptedLate: `Remediation is skipped for Machine ${WORKER}.`,
    });
    expect(planIn(HEALTHY, WORKER, ON)).not.toHaveProperty("typedName");
    expect(planIn(HEALTHY, WORKER, ON, { without }).then).toEqual([later]);
    // Not known to be none.
    expect(planIn(HEALTHY, WORKER, ON, { without, refreshes: { healthChecks: REFUSED } }).then).toEqual([LEFT_OUT]);
    expect(planIn(HEALTHY, WORKER, ON, { without, pending: ["healthChecks"] }).then).toEqual([LEFT_OUT]);
  });

  it("says that a remediation that has begun goes on", () => {
    expect(planIn(REMEDIATING, MEMBER, ON).others).toEqual(["A remediation has begun already, and goes on."]);
  });

  it.each([
    ["first", FIRST, "Unmark as first to go", "When its MachineSet scales down, it goes by the usual order."],
    [
      "remediate",
      REMEDIATE,
      "Withdraw the remediation",
      "The health check judges it again. A Machine that is healthy stays.",
    ],
    [
      "skip",
      SKIP,
      "Stop skipping remediation",
      "Its health checks look at it again, and can replace it at once if it is unhealthy.",
    ],
  ] as const)("says what follows once %s is taken off, and who can set it again", (mark, key, confirm, then) => {
    const off = (manager?: string, ...changes: readonly Change[]) =>
      planIn(HEALTHY, WORKER, { mark, set: false }, { changes: [marked(key, WORKER, manager), ...changes] });

    expect(off()).toMatchObject({
      then: [then],
      others: [],
      notUndone: [],
      confirm,
      accepted: `The mark is off Machine ${WORKER}.`,
      acceptedLate: `The mark is off Machine ${WORKER}.`,
    });
    expect(off()).not.toHaveProperty("typedName");
    expect(off("a-pipeline").others).toEqual(["a-pipeline set this mark, and can set it again."]);
    expect(off("capi-machineset").others).toEqual(["The template of its MachineSet sets this mark, and puts it back."]);
    expect(off("Freelens").others).toEqual([]);
    expect(off("capi-machineset", on("Machine", ofNobody, WORKER)).others).toEqual([]);
  });

  it("says that nothing changes once a mark for the health checks is off, with none that watches the Machine", () => {
    const without = ({ kind }: KubeObject) => kind === "MachineHealthCheck";
    const off = (mark: MachineMark, key: string, setup: Setup) =>
      planIn(HEALTHY, WORKER, { mark, set: false }, { changes: [marked(key, WORKER)], ...setup }).then;

    expect(off("remediate", REMEDIATE, { without })).toEqual([NOTHING_WATCHES]);
    expect(off("skip", SKIP, { without })).toEqual([NOTHING_WATCHES]);
    expect(off("first", FIRST, { without })).not.toContain(NOTHING_WATCHES);
    // Not known to be none.
    expect(off("skip", SKIP, { without, refreshes: { healthChecks: REFUSED } })).not.toContain(NOTHING_WATCHES);
  });

  it("says that nothing scales a Machine that nobody owns, once it is unmarked", () => {
    const changes = [marked(FIRST, WORKER), on("Machine", ofNobody, WORKER)];

    expect(planIn(HEALTHY, WORKER, { mark: "first", set: false }, { changes }).then).toEqual([
      "Nothing scales it down.",
    ]);
  });
});

describe("the plan of Delete beside Force remediation", () => {
  const saferIn = (state: string, name: string, setup: Setup = {}) => {
    const { actions, marks } = bothIn(indexOf(state, setup), name);
    const plan = deletionPlanOf(actions, actions.target, duration);

    return { plan, safer: withSaferWay(plan, marks) };
  };

  it("ends with the safer way for a member whose remediation can be forced", () => {
    const { plan, safer } = saferIn(REMEDIATING, MEMBER);

    expect(safer).toEqual({ ...plan, others: [DRAIN_NO_LIMIT, SAFER] });
    // One that waits for its upgrade checks its etcd before the Pods are moved too, whenever it begins.
    expect(saferIn(REMEDIATING, MEMBER, { changes: [asksForMore] }).safer.others).toEqual([
      DRAIN_NO_LIMIT,
      "Its control plane waits for its upgrade to v1.38.0: no new one is made until that begins.",
      SAFER,
    ]);
  });

  it("is as it was for a worker, for one that is marked, and where Force is off or asks no control plane", () => {
    const without = ({ kind }: KubeObject) => kind === "MachineHealthCheck";
    const same = [
      saferIn(HEALTHY, WORKER),
      saferIn(REMEDIATING, MEMBER, { changes: [on("Machine", annotated(REMEDIATE), MEMBER)] }),
      saferIn(REMEDIATING, MEMBER, { changes: [on("Machine", annotated(SKIP), MEMBER)] }),
      saferIn(REMEDIATING, MEMBER, { without }),
      saferIn(REMEDIATING, MEMBER, { changes: [externally] }),
    ];

    for (const { plan, safer } of same) {
      expect(plan.problem).toBeUndefined();
      expect(safer).toBe(plan);
    }
  });

  it("is as it was where its control plane checks no etcd: not its own, not initialized, being deleted", () => {
    const same = [
      saferIn(REMEDIATING, MEMBER, { changes: externalEtcd }),
      saferIn(REMEDIATING, MEMBER, { changes: [uninitialized] }),
      saferIn(REMEDIATING, MEMBER, { changes: [on("KubeadmControlPlane", going)] }),
    ];

    for (const { plan, safer } of same) {
      expect(plan.problem).toBeUndefined();
      expect(safer).toBe(plan);
    }
  });

  it("is as it was with a problem, or for a Machine that is gone", () => {
    const { actions, marks } = bothIn(indexOf(REMEDIATING), MEMBER);
    const plan = deletionPlanOf(actions, actions.target, duration);

    for (const off of [
      { ...plan, problem: "off" },
      { ...plan, gone: GONE },
    ]) {
      expect(withSaferWay(off, marks)).toBe(off);
    }
  });

  it("is as it was for a member of a control plane that was not read, whose Delete is off", () => {
    const { plan, safer } = saferIn(REMEDIATING, MEMBER, { refreshes: { kubeadmControlPlanes: REFUSED } });

    expect(plan.problem).toBeDefined();
    expect(safer).toBe(plan);
  });
});

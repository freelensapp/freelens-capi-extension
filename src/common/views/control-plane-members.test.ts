/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { providerDeployment, providersOf, READ_NO_DEPLOYMENT, source } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { controlPlaneRowOf, indexContext, listedControlPlanesOf, machineRowOf, StatusMemo } from "./context";
import {
  controlPlaneMembersOf,
  MEMBER_CONDITIONS,
  memberResultsOf,
  memberStatusesOf,
  memberSubjectTarget,
} from "./control-plane-members";
import { noHealthWords } from "./machine-cells";
import { addressOf } from "./tree-address";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData, MachineObject } from "../status/index";
import type { ConditionView } from "./cluster-details";
import type { NodeStatus } from "./cluster-tree";
import type {
  ControlPlaneMember,
  ControlPlaneMembers,
  ControlPlaneMembersInput,
  MemberConditionType,
} from "./control-plane-members";

// The cases of SPEC-0011, "Tests", "Unit", for the Members of a KubeadmControlPlane (P10): from the control planes of
// the fixtures of SPEC-0002, and from copies of them for the states that no fixture holds, which each case writes. What
// holds for every set, and in the tree as on the page, is in `control-plane-details.test.ts`.

interface Writable {
  apiVersion: string;
  kind: string;
  metadata: {
    name: string;
    namespace?: string;
    creationTimestamp?: string;
    deletionTimestamp?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    ownerReferences?: { apiVersion: string; kind: string; name: string; controller?: boolean }[];
  };
  spec: any;
  status?: any;
}

type Change = (controlPlane: Writable, machines: Writable[], objects: Writable[]) => void;

const KIND = "KubeadmControlPlane";
const MACHINE = "cluster.x-k8s.io/Machine";
const REMEDIATING = "control-plane-remediating";
const EXTERNAL = "control-plane-external-etcd";
const HEALTHY = "healthy";
const SINGLE = "control-plane-single";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };
const ETCD = ["EtcdPodHealthy", "EtcdMemberHealthy"];
const WITHOUT_ETCD = ["APIServerPodHealthy", "ControllerManagerPodHealthy", "SchedulerPodHealthy"];

// The objects of a set, changed by the case, which writes into a copy: its control plane, and the Machines that it
// controls, in the order of the files.
function setOf(state: string, change: Change = () => undefined): Writable[] {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];
  const controlPlane = objects.find(({ kind }) => kind === KIND);

  if (controlPlane === undefined) throw new Error(`No ${KIND} in ${state}`);

  const controlled = objects.filter(
    ({ kind, metadata }) =>
      kind === "Machine" && metadata.ownerReferences?.some(({ name }) => name === controlPlane.metadata.name),
  );

  change(controlPlane, controlled, objects);
  return objects;
}

function viewOf(objects: readonly Writable[], options: TreeSourceOptions = {}) {
  const read = treeSourceOf(objects as unknown as KubeObjectData[], { providers: READ_NO_DEPLOYMENT, ...options });
  const index = indexContext({ ...read.objects, clusters: read.clusters });
  const listed = listedControlPlanesOf(index).find(({ kind }) => kind === KIND);

  if (listed === undefined) throw new Error("No KubeadmControlPlane is listed");

  const memo = new StatusMemo();

  return { index, row: controlPlaneRowOf(index, listed, CAPTURE, memo), now: CAPTURE, memo };
}

// The section, over the Machines that the view reads for it.
function sectionOf(given: ControlPlaneMembersInput): ControlPlaneMembers {
  return controlPlaneMembersOf(given.row, memberResultsOf(given));
}

function membersOf(state: string, change?: Change, options?: TreeSourceOptions): ControlPlaneMembers {
  return sectionOf(viewOf(setOf(state, change), options));
}

// The one member of `healthy`, changed by the case.
function memberOf(change?: (machine: Writable) => void, options?: TreeSourceOptions): ControlPlaneMember {
  const { members } = membersOf(HEALTHY, (_controlPlane, [machine]) => change?.(machine), options);

  expect(members).toHaveLength(1);
  return members[0];
}

function conditionOf(object: Writable, type: string): any {
  const found = object.status.conditions.find((condition: { type: string }) => condition.type === type);

  if (found === undefined) throw new Error(`No condition ${type}`);
  return found;
}

function without(object: Writable, ...types: string[]): void {
  object.status.conditions = object.status.conditions.filter(({ type }: { type: string }) => !types.includes(type));
}

// A condition as its row and its cell show it: the weight, the reason and the lines of its message.
function shown(view: ConditionView | undefined): unknown {
  return view === undefined
    ? undefined
    : [view.condition.weight, view.condition.status, view.condition.reason, view.lines.map(({ text }) => text)];
}

function etcdOf({ summaries }: ControlPlaneMembers) {
  return { notManaged: summaries[0].notManaged, condition: shown(summaries[0].condition) };
}

const names = ({ members }: ControlPlaneMembers) => members.map(({ name }) => name);
const nameOfMember = (suffix: string) => `freelens-capi-control-plane-remediating-r8m2q-${suffix}`;

describe("the rows etcd and Components (P10)", () => {
  it("are EtcdClusterHealthy and ControlPlaneComponentsHealthy, in this order, each with its weight, its reason and its message nested", () => {
    const { summaries } = membersOf(REMEDIATING);
    const [etcd, components] = summaries;

    expect(summaries.map(({ id, type, notManaged }) => [id, type, notManaged])).toEqual([
      ["etcd", "EtcdClusterHealthy", false],
      ["components", "ControlPlaneComponentsHealthy", false],
    ]);
    expect(shown(etcd.condition)).toEqual(["Issue", "False", "NotHealthy", [`Machine ${nameOfMember("v5j8k")}:`]]);
    expect(etcd.condition?.lines[0]).toMatchObject({
      text: `Machine ${nameOfMember("v5j8k")}:`,
      children: [{ text: "EtcdMemberHealthy: Etcd reports alarms: NOSPACE" }],
    });
    expect(components.condition?.lines[0].children[0].text).toBe("APIServerPodHealthy: CrashLoopBackOff");
    expect(components.condition?.since).toMatchObject({ state: "written" });
  });

  it("have the weight that the model gives each status", () => {
    const weights = (status: string, reason: string) =>
      membersOf(SINGLE, (controlPlane) => {
        for (const type of ["EtcdClusterHealthy", "ControlPlaneComponentsHealthy"]) {
          Object.assign(conditionOf(controlPlane, type), { status, reason });
        }
      }).summaries.map(({ condition }) => [condition?.condition.weight, condition?.condition.reason]);

    expect(weights("True", "Healthy")).toEqual([
      ["Ok", "Healthy"],
      ["Ok", "Healthy"],
    ]);
    expect(weights("False", "NotHealthy")).toEqual([
      ["Issue", "NotHealthy"],
      ["Issue", "NotHealthy"],
    ]);
    expect(weights("Unknown", "ConnectionDown")).toEqual([
      ["Unknown", "ConnectionDown"],
      ["Unknown", "ConnectionDown"],
    ]);
  });

  it("have no condition for one that the control plane does not report, and none at all with no status", () => {
    const { summaries } = membersOf(SINGLE, (controlPlane) => without(controlPlane, "ControlPlaneComponentsHealthy"));

    expect(summaries.map(({ condition }) => condition === undefined)).toEqual([false, true]);
    expect(membersOf("no-status").summaries).toEqual([
      { id: "etcd", type: "EtcdClusterHealthy", condition: undefined, notManaged: false },
      { id: "components", type: "ControlPlaneComponentsHealthy", condition: undefined, notManaged: false },
    ]);
  });
});

describe("who manages etcd (P10, fact 7)", () => {
  const HELD = ["Ok", "True", "Healthy", []];
  const INSPECTION = ["Unknown", "Unknown", "InspectionFailed", expect.any(Array)];
  const dropsEtcd = (machine: Writable) => {
    machine.spec.readinessGates = machine.spec.readinessGates.filter(
      ({ conditionType }: { conditionType: string }) => !ETCD.includes(conditionType),
    );
  };
  const noCondition = (controlPlane: Writable) => without(controlPlane, "EtcdClusterHealthy");

  it("is the control plane while one Machine at least carries a gate of etcd: the condition or none, and the five columns", () => {
    expect(etcdOf(membersOf(SINGLE))).toEqual({ notManaged: false, condition: HELD });
    expect(membersOf(SINGLE).columns).toEqual(MEMBER_CONDITIONS);
    expect(etcdOf(membersOf(SINGLE, noCondition))).toEqual({ notManaged: false, condition: undefined });

    // One of the two gates on one Machine of three is enough.
    const one = membersOf(REMEDIATING, (_controlPlane, machines) => {
      machines.forEach(dropsEtcd);
      machines[1].spec.readinessGates.push({ conditionType: "EtcdMemberHealthy" });
    });

    expect(one.members).toHaveLength(3);
    expect(etcdOf(one).notManaged).toBe(false);
    expect(one.columns).toEqual(MEMBER_CONDITIONS);
  });

  it("is not the control plane when it has Machines and none carries one: the words, the condition that the object holds, and no column of etcd", () => {
    const held = membersOf(EXTERNAL);
    const none = membersOf(EXTERNAL, noCondition);
    const down = membersOf(EXTERNAL, (controlPlane) => {
      Object.assign(conditionOf(controlPlane, "EtcdClusterHealthy"), { reason: "ConnectionDown", message: "" });
    });

    expect(etcdOf(held)).toMatchObject({ notManaged: true, condition: INSPECTION });
    expect(etcdOf(none)).toEqual({ notManaged: true, condition: undefined });
    expect(etcdOf(down)).toEqual({ notManaged: true, condition: ["Unknown", "Unknown", "ConnectionDown", []] });
    for (const { summaries, columns, members } of [held, none, down]) {
      // It is said of the row etcd alone.
      expect(summaries[1].notManaged).toBe(false);
      expect(columns).toEqual(WITHOUT_ETCD);
      expect(members).toHaveLength(1);
      expect([...members[0].conditions.keys()]).toEqual(WITHOUT_ETCD);
    }
  });

  it.each(ETCD)(
    "is not concluded when the template of the control plane itself names a gate of %s",
    (conditionType) => {
      const names_: Change = (controlPlane) => {
        controlPlane.spec.machineTemplate.spec.readinessGates = [{ conditionType }];
      };
      const held = membersOf(EXTERNAL, names_);
      const none = membersOf(EXTERNAL, (controlPlane, machines, objects) => {
        names_(controlPlane, machines, objects);
        noCondition(controlPlane);
      });

      expect(etcdOf(held)).toMatchObject({ notManaged: false, condition: INSPECTION });
      expect(etcdOf(none)).toEqual({ notManaged: false, condition: undefined });
      expect(held.columns).toEqual(MEMBER_CONDITIONS);
      // The Machine reports neither: the two cells are there, with no condition.
      expect(ETCD.map((type) => held.members[0].conditions.get(type as MemberConditionType))).toEqual([
        undefined,
        undefined,
      ]);
      expect([...held.members[0].conditions.keys()]).toEqual(MEMBER_CONDITIONS);
    },
  );

  it("is still concluded when the template names a gate that is not of etcd", () => {
    const { summaries } = membersOf(EXTERNAL, (controlPlane) => {
      controlPlane.spec.machineTemplate.spec.readinessGates = [{ conditionType: "example.com/NodeAudited" }];
    });

    expect(summaries[0].notManaged).toBe(true);
  });

  it("is not concluded with no Machine, nor while they load or are not read: the condition or none", () => {
    const removes: Change = (_controlPlane, machines, objects) => {
      for (const machine of machines) objects.splice(objects.indexOf(machine), 1);
    };
    const cases = [
      membersOf(EXTERNAL, removes),
      membersOf(EXTERNAL, undefined, { pending: [MACHINE] }),
      membersOf(EXTERNAL, undefined, { failures: { [MACHINE]: [FORBIDDEN] } }),
    ];

    expect(cases.map(({ machines }) => machines.state)).toEqual(["none", "pending", "not-read"]);
    for (const members of cases) {
      expect(etcdOf(members)).toMatchObject({
        notManaged: false,
        condition: INSPECTION,
      });
      expect(members.members).toEqual([]);
    }
    expect(
      etcdOf(
        membersOf(EXTERNAL, (controlPlane, machines, objects) => {
          removes(controlPlane, machines, objects);
          noCondition(controlPlane);
        }),
      ),
    ).toEqual({ notManaged: false, condition: undefined });
  });
});

describe("the Machines (P10)", () => {
  it("are counted by their health, worst first", () => {
    expect(membersOf(REMEDIATING).machines).toEqual({
      state: "counted",
      total: 3,
      counts: "3 Machines: 1 Unhealthy, 2 Healthy",
    });
    expect(membersOf("no-status").machines).toEqual({ state: "none" });
  });

  it("are not read after a refusal, with the message and the permission, and the two rows stay", () => {
    const { machines, summaries } = membersOf(REMEDIATING, undefined, { failures: { [MACHINE]: [FORBIDDEN] } });

    expect(machines).toEqual({
      state: "not-read",
      why: "Not read. Its kind could not be read in the namespace of the Cluster.",
      messages: [FORBIDDEN.message],
      permission: "get, list and watch on machines of cluster.x-k8s.io",
    });
    expect(summaries).toEqual(membersOf(REMEDIATING).summaries);
  });

  it("are the oldest first, by the creation as an instant, and then the name", () => {
    const [first, second, third] = ["c4w7d", "f2n9s", "v5j8k"].map(nameOfMember);
    const created = (...times: (string | undefined)[]) =>
      names(
        membersOf(REMEDIATING, (_controlPlane, machines) => {
          expect(machines.map(({ metadata }) => metadata.name)).toEqual([first, second, third]);
          machines.forEach((machine, position) => {
            machine.metadata.creationTimestamp = times[position];
          });
        }),
      );

    expect(created("2025-12-31T23:30:00Z", "2025-12-31T23:20:00Z", "2025-12-31T23:10:00Z")).toEqual([
      third,
      second,
      first,
    ]);
    // An offset is not the text of an earlier time.
    expect(created("2025-12-31T23:30:00Z", "2026-01-01T00:20:00+01:00", "2025-12-31T23:40:00Z")).toEqual([
      second,
      first,
      third,
    ]);
    // Two of one time: by the name, wherever the read put them.
    const time = "2025-12-31T23:30:00Z";
    const reversed = membersOf(REMEDIATING, (_controlPlane, machines, objects) => {
      for (const machine of machines) {
        machine.metadata.creationTimestamp = time;
        objects.splice(objects.indexOf(machine), 1);
        objects.unshift(machine);
      }
    });

    expect(names(reversed)).toEqual([first, second, third]);
    // One with no time comes last.
    expect(created(undefined, time, time)).toEqual([second, third, first]);
  });

  it("leave out a Machine of another control plane, and one with the label of this one and no controller", () => {
    const members = membersOf(REMEDIATING, (controlPlane, [first, second]) => {
      const [owner] = first.metadata.ownerReferences ?? [];

      owner.name = "another";
      second.metadata.ownerReferences = [{ ...owner, name: controlPlane.metadata.name, controller: false }];
      expect(second.metadata.labels).toHaveProperty("cluster.x-k8s.io/control-plane");
    });

    expect(names(members)).toEqual([nameOfMember("v5j8k")]);
    expect(members.machines).toMatchObject({ state: "counted", total: 1 });
  });

  it("give the results of the model behind their rows, in their order, for the clock of the view", () => {
    const given = viewOf(setOf(REMEDIATING));
    const results = memberStatusesOf(memberResultsOf(given));
    const machines = sectionOf(given).members.map(({ name }) =>
      given.index.objects.machines.items.find((m) => m.metadata.name === name),
    );

    expect(results).toHaveLength(3);
    results.forEach((result, position) => {
      const machine = machines[position] as MachineObject;

      expect(result).toBe(machineRowOf(given.index, machine, given.now, given.memo).status);
    });
  });

  it("have in the tree the result of their node, whatever the row of their page would say", () => {
    const given = viewOf(setOf(HEALTHY));
    const [machine] = given.index.objects.machines.items.filter(({ metadata }) =>
      metadata.ownerReferences?.some(({ kind }) => kind === KIND),
    );
    const { status } = machineRowOf(given.index, machine, given.now, given.memo);
    const node = addressOf("cluster.x-k8s.io", "Machine", machine.metadata.name ?? "");
    const inTree = (change: Partial<NodeStatus>): ControlPlaneMembersInput => ({
      ...given,
      statusOf: (id) =>
        id === node ? { status, context: { now: CAPTURE }, key: "of-the-node", pending: false, ...change } : undefined,
    });
    const unhealthy: NodeStatus["status"] = {
      ...status,
      health: { health: "Unhealthy", restsOn: { form: "none" }, issues: [] },
    };
    const { members, machines } = sectionOf(inTree({ status: unhealthy }));

    expect(members[0].health.mark?.word).toBe("Unhealthy");
    expect(machines).toMatchObject({ counts: "1 Machine: 1 Unhealthy" });
    expect(memberStatusesOf(memberResultsOf(inTree({ status: unhealthy })))).toEqual([unhealthy]);
    // The weights of its conditions come with it.
    expect(shown(members[0].conditions.get("APIServerPodHealthy"))).toEqual(["Ok", "True", "Running", []]);

    const waiting = sectionOf(inTree({ pending: true }));

    expect(waiting.members[0].pending).toBe(true);
    expect(waiting.machines).toMatchObject({ total: 1, counts: undefined });
    // A Machine that the tree holds no node of is that of its row.
    expect(sectionOf({ ...given, statusOf: () => undefined })).toEqual(sectionOf(given));
  });
});

describe("a member (P10)", () => {
  const NAME = "freelens-capi-healthy-d2lgq-zqlcx";

  it("has its name, its node of the tree, and its Node, which none has before it registers", () => {
    expect(memberOf()).toMatchObject({
      namespace: "freelens-capi-healthy",
      name: NAME,
      node: addressOf("cluster.x-k8s.io", "Machine", NAME),
      nodeName: NAME,
    });

    const named = (nodeRef: unknown) =>
      memberOf((machine) => {
        machine.status.nodeRef = nodeRef;
      }).nodeName;

    expect(named({ name: "ip-10-0-0-1" })).toBe("ip-10-0-0-1");
    expect(named({ name: "" })).toBeUndefined();
    expect(named(undefined)).toBeUndefined();
  });

  it("has the version of the list of the Machines: one, both when its kubelet reports another, and the mark of UpToDate", () => {
    const upToDate = (reason: string) => (machine: Writable) => {
      Object.assign(conditionOf(machine, "UpToDate"), {
        status: "False",
        reason,
        message: "* the first\n* the second",
      });
    };

    expect(memberOf().version).toMatchObject({ text: "v1.37.0", mark: undefined });
    expect(
      memberOf((machine) => {
        machine.status.nodeInfo.kubeletVersion = "v1.36.4";
      }).version.text,
    ).toBe("wanted v1.37.0, reported v1.36.4");

    const updating = memberOf(upToDate("Updating")).version;
    const old = memberOf(upToDate("NotUpToDate")).version;

    expect(updating.mark).toEqual({ word: "Updating", tone: "info" });
    expect(old.mark).toEqual({ word: "Not up to date", tone: "warning" });
    expect(old.tooltip.at(-1)).toBe("Not up to date: * the first");
  });

  it("has in its State the activities, none for a Machine that is Idle, then its health", () => {
    const stateOf = ({ activity, health }: ControlPlaneMember) => [
      ...activity.marks.map(({ word, state }) => (state === undefined ? word : `${word} ${state}`)),
      health.mark?.word ?? `N/A ${health.none}`,
    ];
    const one = (machine: Writable) => {
      Object.assign(conditionOf(machine, "Updating"), { status: "True", reason: "InPlaceUpdating" });
    };

    expect(stateOf(memberOf())).toEqual(["Healthy"]);
    expect(stateOf(memberOf(one))).toEqual(["Updating", "Healthy"]);
    expect(
      stateOf(
        memberOf((machine) => {
          one(machine);
          machine.metadata.annotations = { ...machine.metadata.annotations, "cluster.x-k8s.io/paused": "" };
        }),
      ),
    ).toEqual(["Paused", "Updating Blocked", "Healthy"]);
  });

  it("has no health while it is deleting, with the words of the list, and the conditions that the control plane wrote", () => {
    const member = memberOf((machine) => {
      machine.metadata.deletionTimestamp = "2025-12-31T23:59:00Z";
      Object.assign(conditionOf(machine, "Deleting"), { status: "True", reason: "DrainingNode" });
      Object.assign(conditionOf(machine, "EtcdMemberHealthy"), {
        status: "False",
        reason: "Deleting",
        message: "Machine is deleting",
      });
    });

    expect(member.activity.marks.map(({ word }) => word)).toEqual(["Deleting"]);
    expect(member.health).toMatchObject({ mark: undefined, none: "deleting", deletingStage: "DrainingNode" });
    expect(noHealthWords(member.health)).toBe("No health: the Machine is deleting, at the stage DrainingNode");
    expect(shown(member.conditions.get("EtcdMemberHealthy"))).toEqual([
      "Issue",
      "False",
      "Deleting",
      ["Machine is deleting"],
    ]);
  });

  it("has each condition with the weight that the model gives it, its reason, its message nested and its instant", () => {
    const [, , down] = membersOf(REMEDIATING).members;

    expect([...down.conditions].map(([type, view]) => [type, ...(shown(view) as unknown[])])).toEqual([
      ["APIServerPodHealthy", "Issue", "False", "Failed", ["CrashLoopBackOff"]],
      ["ControllerManagerPodHealthy", "Ok", "True", "Running", []],
      ["SchedulerPodHealthy", "Ok", "True", "Running", []],
      ["EtcdPodHealthy", "Ok", "True", "Running", []],
      ["EtcdMemberHealthy", "Issue", "False", "NotHealthy", ["Etcd reports alarms: NOSPACE"]],
    ]);

    const unreachable = memberOf((machine) => {
      Object.assign(conditionOf(machine, "SchedulerPodHealthy"), {
        status: "Unknown",
        reason: "ConnectionDown",
        message: "Remote connection down:\n* since the last probe",
        lastTransitionTime: "2025-12-31T23:50:00Z",
      });
    }).conditions.get("SchedulerPodHealthy");

    expect(shown(unreachable)).toEqual([
      "Unknown",
      "Unknown",
      "ConnectionDown",
      ["Remote connection down:", "since the last probe"],
    ]);
    expect(unreachable?.since).toEqual({ state: "written", text: "2025-12-31T23:50:00Z" });
  });

  it("has a column with no condition for one that the Machine does not report, and for each with no status", () => {
    const { conditions } = memberOf((machine) => without(machine, "EtcdPodHealthy"));
    const bare = memberOf((machine) => {
      delete machine.status;
    });

    expect([...conditions.keys()]).toEqual(MEMBER_CONDITIONS);
    expect(conditions.get("EtcdPodHealthy")).toBeUndefined();
    expect(conditions.get("EtcdMemberHealthy")).toBeDefined();
    expect([...bare.conditions.values()]).toEqual(MEMBER_CONDITIONS.map(() => undefined));
    expect(bare.health.mark?.word).toBe("Unknown");
  });

  it("waits for an input of the model that still loads", () => {
    const pending = { pending: ["cluster.x-k8s.io/MachineHealthCheck"] };

    expect(memberOf().pending).toBe(false);
    expect(memberOf(undefined, pending).pending).toBe(true);
    expect(membersOf(HEALTHY, undefined, pending).machines).toEqual({ state: "counted", total: 1, counts: undefined });
  });

  it("gives its health the time of a read of the controllers that the host does not follow, that of its control plane", () => {
    const down = providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "False");
    const given = viewOf(setOf(HEALTHY), { providers: providersOf(source("deployments", [down])) });
    const [member] = sectionOf({ ...given, row: { ...given.row, controllersReadOnce: 42 } }).members;

    expect(member.health).toMatchObject({ stale: [{ cause: "Controller not available", readOnce: 42 }] });
  });
});

describe("a name in a message of the control plane (P11)", () => {
  const targetOf = (kind: string, name: string, options?: TreeSourceOptions, change?: Change) => {
    const { index, row } = viewOf(setOf(REMEDIATING, change), options);

    return memberSubjectTarget(index, row.object, kind, name);
  };
  const NAMESPACE = `freelens-capi-${REMEDIATING}`;
  const MEMBER = nameOfMember("v5j8k");

  it.each(["Machine", "Machines"])("opens a Machine that the view read in its namespace, named as %s", (kind) => {
    expect(targetOf(kind, MEMBER)).toEqual({
      form: "machine",
      namespace: NAMESPACE,
      name: MEMBER,
      node: addressOf("cluster.x-k8s.io", "Machine", MEMBER),
    });
  });

  it("is text for a Machine that is gone, one of another namespace, another kind and the control plane itself", () => {
    const text = { form: "text" };

    expect(targetOf("Machine", "gone")).toEqual(text);
    expect(
      targetOf("Machine", MEMBER, undefined, (_controlPlane, machines) => {
        machines[2].metadata.namespace = "another";
      }),
    ).toEqual(text);
    expect(targetOf("Node", MEMBER)).toEqual(text);
    expect(targetOf(KIND, `${NAMESPACE}-r8m2q`)).toEqual(text);
  });

  it("is text while the Machines are not read", () => {
    expect(targetOf("Machine", MEMBER, { failures: { [MACHINE]: [FORBIDDEN] } })).toEqual({ form: "text" });
  });
});

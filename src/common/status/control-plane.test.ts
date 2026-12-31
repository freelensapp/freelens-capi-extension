// The rules of a KubeadmControlPlane and of a KubeadmConfig, and their templates (SPEC-0003, "Tests", "Unit", and
// "The rule of each kind", KubeadmControlPlane and KubeadmConfig; SPEC-0001, R2.74 to R2.83 and H1): `Available` and
// `Ready` that sum them up, each condition that makes a KubeadmControlPlane Degraded, its checks `False` while a
// Machine joins, an etcd member with no Machine yet included, in the tone of progress while it scales (D2), and what
// makes neither Degraded. The objects come from the fixtures of SPEC-0002 (test/status-objects.ts); a case that
// changes one says what it changes.

import { describe, expect, it } from "vitest";
import {
  at,
  contextOf,
  healthy,
  noStatus,
  provisioning,
  scalingUp,
  scalingUpHeld,
  upgrading,
  withCondition,
  withMetadata,
  withoutCondition,
  withSpec,
  withStatus,
  withThirdPartyCondition,
} from "../../../test/status-objects";
import {
  heldByControlPlane,
  KCP_CLEANUP_HOOK,
  managesEtcd,
  memberRemovalOf,
  notReadyForAnother,
  statusOf,
} from "./index";

import type { ClusterObject, Health, KubeObjectData, MachineObject, MemberInput, MemberRemoval } from "./index";

function healthOf(object: KubeObjectData): Health {
  return statusOf(object, contextOf({ cluster: healthy.cluster })).health;
}

function issueTypesOf(health: Health): string[] {
  return health.health === "none"
    ? []
    : health.issues.map((issue) => (issue.form === "condition" ? issue.type : issue.form));
}

describe("a KubeadmControlPlane", () => {
  it("reads Healthy when Available is True and nothing it counts is an issue", () => {
    expect(healthOf(healthy.kubeadmControlPlane)).toMatchObject({
      health: "Healthy",
      restsOn: { form: "condition", type: "Available" },
      issues: [],
    });
  });

  it("reads Degraded from its checks of etcd while a Machine joins, an etcd member with no Machine yet included", () => {
    const health = healthOf(scalingUp.kubeadmControlPlane);

    expect(health.health).toBe("Degraded");
    expect(issueTypesOf(health)).toEqual(["EtcdClusterHealthy", "MachinesReady"]);
    expect(health.health !== "none" && health.issues[0]).toMatchObject({
      condition: { message: expect.stringContaining("does not have a corresponding Machine") },
    });
  });

  it("reads Degraded in the tone of progress while a Machine joins, then of a warning past its threshold (D1, D2)", () => {
    // The fixtures of scaling-up have no Cluster and no Machine object: its Scaling up, since 23:59:36, takes the
    // threshold of one Machine, 600 seconds, with no floor.
    const passesAt = Date.parse("2025-12-31T23:59:36Z") + 600_000;
    const at = (now: number) =>
      statusOf(scalingUp.kubeadmControlPlane, contextOf({ machines: [], healthChecks: [], now }));

    expect(at(passesAt - 1)).toMatchObject({
      health: { health: "Degraded" },
      activities: { activities: [{ name: "Scaling up", state: "Progressing" }] },
      tone: { tone: "progress", setBy: { activity: { name: "Scaling up" } } },
    });
    expect(at(passesAt)).toMatchObject({ health: { health: "Degraded" }, tone: { tone: "warning" } });
  });

  it.each(["ControlPlaneComponentsHealthy", "Initialized", "CertificatesAvailable"])(
    "reads Degraded from %s while Available is True",
    (type) => {
      // The control plane of healthy with that condition changed to `False`.
      const health = healthOf(withCondition(healthy.kubeadmControlPlane, type, { status: "False" }));

      expect(health.health).toBe("Degraded");
      expect(issueTypesOf(health)).toEqual([type]);
    },
  );

  it("reads Degraded from MachinesReady during an upgrade, and leaves out MachinesUpToDate (P4)", () => {
    expect(issueTypesOf(healthOf(upgrading.kubeadmControlPlane))).toEqual(["MachinesReady"]);
    expect(issueTypesOf(healthOf(scalingUpHeld.kubeadmControlPlane))).toEqual(["MachinesReady"]);
  });

  it("is not made Degraded by an EtcdClusterHealthy that stays Unknown, as with external etcd", () => {
    const external = withCondition(healthy.kubeadmControlPlane, "EtcdClusterHealthy", {
      status: "Unknown",
      reason: "HealthUnknown",
    });

    expect(healthOf(external)).toMatchObject({ health: "Healthy", issues: [] });
  });

  it("reads Unhealthy before it is initialized, as the project says, and Unknown with no status", () => {
    expect(healthOf(provisioning.kubeadmControlPlane)).toMatchObject({
      health: "Unhealthy",
      restsOn: { condition: { message: "Control plane not yet initialized" } },
    });
    expect(healthOf(noStatus.kubeadmControlPlane).health).toBe("Unknown");
  });

  it("reads Degraded from a condition of a third party that is False, which Available leaves out (H1)", () => {
    expect(healthOf(withThirdPartyCondition(healthy.kubeadmControlPlane))).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "example.com/BackupReady" }],
    });
  });

  it("has no phase", () => {
    expect(statusOf(healthy.kubeadmControlPlane, contextOf()).phase).toBeUndefined();
  });

  it("notes the deprecated failure (P6)", () => {
    const failed = withStatus(healthy.kubeadmControlPlane, {
      deprecated: { v1beta1: { failureMessage: "etcd failed" } },
    });

    const context = contextOf({ cluster: healthy.cluster, machines: [healthy.controlPlaneMachine] });

    expect(statusOf(failed, context).notes).toEqual([
      { code: "deprecated-failure", reason: undefined, message: "etcd failed" },
    ]);
  });
});

describe("a KubeadmConfig", () => {
  it("reads Healthy when Ready is True", () => {
    expect(healthOf(healthy.kubeadmConfig)).toMatchObject({
      health: "Healthy",
      restsOn: { form: "condition", type: "Ready" },
      issues: [],
    });
  });

  it("reads Unhealthy while it waits for the control plane, which only the message tells from a failure", () => {
    expect(healthOf(provisioning.workerKubeadmConfig)).toMatchObject({
      health: "Unhealthy",
      restsOn: { condition: { status: "False" } },
    });
  });

  it("is made Degraded by none of its own conditions, which are the inputs of Ready, and by one of a third party", () => {
    // The config of healthy with its `DataSecretAvailable` changed to `False`, while its `Ready` stays `True`.
    const stale = withCondition(healthy.kubeadmConfig, "DataSecretAvailable", {
      status: "False",
      reason: "NotAvailable",
    });

    expect(healthOf(stale)).toMatchObject({ health: "Healthy", issues: [] });
    expect(
      healthOf(
        withCondition(healthy.kubeadmConfig, "CertificatesAvailable", { status: "False", reason: "NotAvailable" }),
      ),
    ).toMatchObject({ health: "Healthy", issues: [] });
    expect(healthOf(noStatus.kubeadmConfig).health).toBe("Unknown");
    expect(healthOf(withThirdPartyCondition(healthy.kubeadmConfig))).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "example.com/BackupReady" }],
    });
  });
});

describe("the deprecated failure of a KubeadmConfig (P6)", () => {
  it("notes it, since its schema keeps it", () => {
    const failed = withStatus(healthy.kubeadmConfig, {
      deprecated: { v1beta1: { failureReason: "DataSecretGenerationFailed", failureMessage: "no join token" } },
    });
    const context = contextOf({ cluster: healthy.cluster, machines: [healthy.controlPlaneMachine] });

    expect(statusOf(failed, context).notes).toEqual([
      { code: "deprecated-failure", reason: "DataSecretGenerationFailed", message: "no join token" },
    ]);
  });
});

describe("the templates of kubeadm", () => {
  it.each([
    ["KubeadmControlPlaneTemplate", healthy.kubeadmControlPlaneTemplate],
    ["KubeadmConfigTemplate", healthy.kubeadmConfigTemplate],
    ["KubeadmControlPlaneTemplate with no status", noStatus.kubeadmControlPlaneTemplate],
    ["KubeadmConfigTemplate with no status", noStatus.kubeadmConfigTemplate],
  ])("gives a %s no health", (_, template) => {
    expect(healthOf(template)).toEqual({ health: "none", because: "no status" });
  });
});

// What the removal of a member does (SPEC-0021, "What the control plane loses", U2): members made from the control plane
// Machine of healthy, whose five conditions are True, each under a name of its own.

const POD_CONDITIONS = ["APIServerPodHealthy", "ControllerManagerPodHealthy", "SchedulerPodHealthy", "EtcdPodHealthy"];
const MEMBER_CONDITIONS = [...POD_CONDITIONS, "EtcdMemberHealthy"];

function ownedBy(apiVersion: string, kind: string, name: string) {
  return { ownerReferences: [{ apiVersion, kind, name, controller: true }] };
}

const KUBEADM = ownedBy("controlplane.cluster.x-k8s.io/v1beta2", "KubeadmControlPlane", "cp");
const OTHER_PROVIDER = ownedBy("controlplane.cluster.x-k8s.io/v1alpha1", "OtherControlPlane", "cp");

type Change = (machine: MachineObject) => MachineObject;

function member(name: string, ...changes: readonly Change[]): MachineObject {
  const machine = withMetadata(healthy.controlPlaneMachine as MachineObject, { name, ...KUBEADM });

  return changes.reduce((changed, change) => change(changed), machine);
}

const says =
  (status: string, ...types: readonly string[]): Change =>
  (machine) =>
    types.reduce((changed, type) => withCondition(changed, type, { status }), machine);
const lacks =
  (...types: readonly string[]): Change =>
  (machine) =>
    types.reduce((changed, type) => withoutCondition(changed, type), machine);
const joining: Change = (machine) => withStatus(machine, { nodeRef: undefined });
const goingSince =
  (seconds: number): Change =>
  (machine) =>
    withMetadata(machine, { deletionTimestamp: at(seconds) });
const ownedByOther: Change = (machine) => withMetadata(machine, OTHER_PROVIDER);
const external: Change = (machine) =>
  withSpec(lacks("EtcdPodHealthy", "EtcdMemberHealthy")(machine), {
    readinessGates: [{ conditionType: "APIServerPodHealthy" }],
  });

const CONTROL_PLANE = withMetadata(healthy.kubeadmControlPlane as KubeObjectData, { name: "cp" });
const CLUSTER = healthy.cluster as ClusterObject;
const going = <T extends object>(object: T): T => withMetadata(object, { deletionTimestamp: at(-60) });
const initialized = (changes: Record<string, unknown>) => withCondition(CLUSTER, "ControlPlaneInitialized", changes);

function inputOf(machines: readonly MachineObject[], changes: Partial<MemberInput> = {}): MemberInput {
  return { cluster: CLUSTER, controlPlane: CONTROL_PLANE, machines, ...changes };
}

// The removal of `a` with the others that stay.
function removalWith(others: readonly MachineObject[], changes: Partial<MemberInput> = {}, a = member("a")) {
  return memberRemovalOf(a, inputOf([a, ...others], changes));
}

const FREE: MemberRemoval = { answer: "free" };
const LAST: MemberRemoval = { answer: "last" };

describe("whether a KubeadmControlPlane manages its etcd (SPEC-0011, P10)", () => {
  it("is told by the gates of its Machines, and of its template", () => {
    const template = withSpec(CONTROL_PLANE, {
      machineTemplate: { spec: { readinessGates: [{ conditionType: "EtcdPodHealthy" }] } },
    });

    expect(managesEtcd(CONTROL_PLANE, [member("a", external), member("b")])).toBe(true);
    expect(managesEtcd(CONTROL_PLANE, [member("a", external), member("b", external)])).toBe(false);
    expect(managesEtcd(template, [member("a", external)])).toBe(true);
  });

  it("is taken as true with no Machine, and with gates that cannot be read", () => {
    expect(managesEtcd(CONTROL_PLANE, [])).toBe(true);
    expect(managesEtcd(CONTROL_PLANE, [withSpec(member("a"), { readinessGates: "none" })])).toBe(false);
    expect(managesEtcd(CONTROL_PLANE, [withSpec(member("a"), { readinessGates: ["EtcdPodHealthy"] })])).toBe(false);
  });
});

describe("the removal of a member of a control plane (SPEC-0021, P5)", () => {
  it("is free while its Cluster or its control plane is deleting, whatever else is not read (F2)", () => {
    expect(removalWith([], { cluster: going(CLUSTER) })).toEqual(FREE);
    expect(removalWith([], { controlPlane: going(CONTROL_PLANE) })).toEqual(FREE);
    expect(
      memberRemovalOf(member("a"), { cluster: going(CLUSTER), controlPlane: undefined, machines: undefined }),
    ).toEqual(FREE);
  });

  it.each([
    ["False", "NotInitialized", FREE],
    ["Unknown", "ControlPlaneDoesNotExist", FREE],
    ["Unknown", "InternalError", { answer: "not-known", why: "not-told" }],
    ["True", "Initialized", LAST],
  ] as const)("of the last one, with ControlPlaneInitialized %s, %s (F11)", (status, reason, removal) => {
    expect(removalWith([], { cluster: initialized({ status, reason }) })).toEqual(removal);
  });

  it("is not known while the Cluster does not say whether it started: no condition, no list, no status", () => {
    const notTold = { answer: "not-known", why: "not-told" };

    expect(removalWith([], { cluster: withoutCondition(CLUSTER, "ControlPlaneInitialized") })).toEqual(notTold);
    expect(removalWith([], { cluster: withStatus(CLUSTER, { conditions: "none" }) })).toEqual(notTold);
    expect(
      removalWith([member("b")], { cluster: initialized({ status: "Unknown", reason: "InternalError" }) }),
    ).toEqual(notTold);
  });

  it.each(["cluster", "controlPlane", "machines"] as const)("is not known with no %s read", (input) => {
    expect(removalWith([member("b"), member("c")], { [input]: undefined })).toEqual({
      answer: "not-known",
      why: "not-read",
    });
  });

  it("says not read before not told, and free of a Cluster never initialized before both", () => {
    const untold = withoutCondition(CLUSTER, "ControlPlaneInitialized");

    expect(removalWith([], { cluster: untold, machines: undefined })).toEqual({
      answer: "not-known",
      why: "not-read",
    });
    expect(removalWith([], { cluster: initialized({ status: "False" }), machines: undefined })).toEqual(FREE);
  });

  it("is that of the last one when no other stays, whoever owns it", () => {
    expect(removalWith([])).toEqual(LAST);
    expect(removalWith([], { controlPlane: "none" }, member("a", ownedByOther))).toEqual(LAST);
    // Before the row of the one that is going.
    expect(removalWith([member("b", goingSince(-30))])).toEqual(LAST);
  });

  it("is that of the last one of a KubeadmControlPlane, though a Machine of another owner stays", () => {
    expect(removalWith([member("b", ownedByOther)])).toEqual(LAST);
  });

  it("names the other that is going, the one that began first, then the first by name (F12)", () => {
    const b = member("b", goingSince(-30));

    // Before what the others lack.
    expect(removalWith([member("c", says("False", ...MEMBER_CONDITIONS)), b])).toEqual({
      answer: "another-going",
      name: "b",
    });
    expect(removalWith([member("d"), member("c", goingSince(-40)), b])).toEqual({ answer: "another-going", name: "c" });
    expect(removalWith([member("d"), member("c", goingSince(-30)), b])).toEqual({ answer: "another-going", name: "b" });
    // One of another owner does not hold it.
    expect(removalWith([member("b", ownedByOther, goingSince(-30)), member("c"), member("d")])).toEqual(FREE);
  });

  it("of another provider is free when it is not the last, whatever its members say", () => {
    const other = member("b", ownedByOther, says("False", ...MEMBER_CONDITIONS));

    expect(removalWith([other], {}, member("a", ownedByOther))).toEqual(FREE);
    expect(removalWith([other, member("c", goingSince(-30))], {}, member("a", ownedByOther))).toEqual(FREE);
  });

  it("is free with 2, 3 and 5 members that are healthy", () => {
    for (const names of ["b", "bc", "bcde"]) expect(removalWith([...names].map((name) => member(name)))).toEqual(FREE);
  });

  it.each(POD_CONDITIONS)("is refused when no other has its %s, and warned of when it is not known (F8)", (type) => {
    const answer = { answer: "components", notHealthy: ["b", "c"] };

    expect(removalWith([member("c", says("False", type)), member("b", says("False", type))])).toEqual({
      ...answer,
      proven: true,
      notKnown: [],
    });
    for (const unknown of [says("Unknown", type), lacks(type)]) {
      expect(removalWith([member("c", says("False", type)), member("b", unknown)])).toEqual({
        ...answer,
        proven: false,
        notKnown: ["b"],
      });
    }
    // One healthy is enough for the Pods.
    expect(removalWith([member("b", says("False", type)), member("c")])).toEqual(FREE);
  });

  it("counts a member with one Pod False and another Unknown as proven not healthy", () => {
    const mixed = member("b", says("False", "APIServerPodHealthy"), says("Unknown", "SchedulerPodHealthy"));

    expect(removalWith([mixed])).toEqual({ answer: "components", proven: true, notHealthy: ["b"], notKnown: [] });
  });

  it("does not take a False of a member that is still joining for a proof", () => {
    expect(removalWith([member("b", joining, says("False", "SchedulerPodHealthy"))])).toEqual({
      answer: "components",
      proven: false,
      notHealthy: ["b"],
      notKnown: ["b"],
    });
  });

  it("names every member not known of either answer when neither is proven", () => {
    const pods = member("c", says("Unknown", "SchedulerPodHealthy"));
    const etcd = member("b", says("False", "SchedulerPodHealthy"), says("Unknown", "EtcdMemberHealthy"));

    expect(removalWith([pods, etcd])).toEqual({
      answer: "components",
      proven: false,
      notHealthy: ["b", "c"],
      notKnown: ["b", "c"],
    });
  });

  // `members` are those that stay; the changes are those of the first of them, `b` (F9).
  it.each([
    [1, "False", says("False", "EtcdMemberHealthy"), { proven: true, healthy: 0, needed: 1, notKnown: [] }],
    [1, "Unknown", says("Unknown", "EtcdMemberHealthy"), { proven: false, healthy: 0, needed: 1, notKnown: ["b"] }],
    [1, "missing", lacks("EtcdMemberHealthy"), { proven: false, healthy: 0, needed: 1, notKnown: ["b"] }],
    [1, "joining", joining, { proven: false, healthy: 0, needed: 1, notKnown: ["b"] }],
    [2, "False", says("False", "EtcdMemberHealthy"), { proven: true, healthy: 1, needed: 2, notKnown: [] }],
    [2, "Unknown", says("Unknown", "EtcdMemberHealthy"), { proven: false, healthy: 1, needed: 2, notKnown: ["b"] }],
    [2, "missing", lacks("EtcdMemberHealthy"), { proven: false, healthy: 1, needed: 2, notKnown: ["b"] }],
    [2, "joining", joining, { proven: false, healthy: 1, needed: 2, notKnown: ["b"] }],
    [
      2,
      "joining with a False",
      (machine: MachineObject) => joining(says("False", "EtcdMemberHealthy")(machine)),
      { proven: false, healthy: 1, needed: 2, notKnown: ["b"] },
    ],
    [4, "False", says("False", "EtcdMemberHealthy"), undefined],
    [4, "Unknown", says("Unknown", "EtcdMemberHealthy"), undefined],
    [4, "missing", lacks("EtcdMemberHealthy"), undefined],
    // The quorum is there, but a member that joins makes the answer no.
    [4, "joining", joining, { proven: false, healthy: 3, needed: 3, notKnown: ["b"] }],
  ] as const)("asks for the quorum of the %i that stay, one %s (F9)", (members, _, change, expected) => {
    const others = [member("b", change), ...["c", "d", "e"].slice(0, members - 1).map((name) => member(name))];

    expect(removalWith(others)).toEqual(
      expected === undefined ? FREE : { answer: "etcd", members, notHealthy: ["b"], ...expected },
    );
  });

  it("is proven when the quorum is lost even with every member that is not known", () => {
    const [no, unknown] = [says("False", "EtcdMemberHealthy"), says("Unknown", "EtcdMemberHealthy")];
    const four = (...changes: readonly Change[]) => removalWith(changes.map((change, i) => member("bcde"[i], change)));
    const same: Change = (machine) => machine;

    expect(removalWith([member("b", no), member("c", unknown)])).toEqual({
      answer: "etcd",
      proven: true,
      healthy: 0,
      members: 2,
      needed: 2,
      notHealthy: ["b", "c"],
      notKnown: ["c"],
    });
    expect(four(no, unknown, same, same)).toMatchObject({ proven: false, healthy: 2, notHealthy: ["b", "c"] });
    expect(four(no, no, unknown, same)).toMatchObject({ proven: true, healthy: 1, notKnown: ["d"] });
  });

  it("refuses what etcd proves though what the Pods say is not known (P5)", () => {
    const b = member("b", says("Unknown", "SchedulerPodHealthy"), says("False", "EtcdMemberHealthy"));

    expect(removalWith([b])).toMatchObject({ answer: "etcd", proven: true });
    // Both proven, or neither: the order in which the control plane asks.
    expect(removalWith([member("b", says("False", ...MEMBER_CONDITIONS))])).toMatchObject({ answer: "components" });
    expect(removalWith([member("b", says("Unknown", ...MEMBER_CONDITIONS))])).toMatchObject({ answer: "components" });
  });

  it("does not ask for etcd that the control plane does not manage, nor of a Machine with no Node", () => {
    const outside = [member("b", external), member("c", external)];
    const lost = member("b", says("False", "EtcdMemberHealthy"));

    expect(removalWith(outside, {}, member("a", external))).toEqual(FREE);
    expect(
      removalWith([member("b", external, says("False", "SchedulerPodHealthy"))], {}, member("a", external)),
    ).toMatchObject({ answer: "components", proven: true });
    expect(removalWith([lost], {}, member("a", joining))).toEqual(FREE);
  });

  it("reads the etcd of a control plane that is not there from its Machines", () => {
    expect(removalWith([member("b", says("False", "EtcdMemberHealthy"))], { controlPlane: "none" })).toMatchObject({
      answer: "etcd",
    });
    expect(removalWith([member("b", external)], { controlPlane: "none" }, member("a", external))).toEqual(FREE);
  });

  it("takes the conditions of a member that cannot be read as missing", () => {
    const unread = member("b", (machine) => withStatus(machine, { conditions: "none" }));

    expect(removalWith([unread])).toEqual({
      answer: "components",
      proven: false,
      notHealthy: ["b"],
      notKnown: ["b"],
    });
  });
});

describe("the others that a control plane waits for before it makes a new member (SPEC-0021, F12)", () => {
  const waitsFor = (...others: readonly MachineObject[]) =>
    notReadyForAnother(member("a"), CONTROL_PLANE, [member("a", says("False", ...MEMBER_CONDITIONS)), ...others]);

  it("are none while each has its Node, its Pods and its member of etcd healthy, whatever the one that goes has", () => {
    expect(waitsFor(member("b"), member("c"))).toEqual([]);
    expect(waitsFor()).toEqual([]);
  });

  it.each(MEMBER_CONDITIONS)("are those whose %s is not True, or is not there", (type) => {
    const others = [member("d", lacks(type)), member("c", says("Unknown", type)), member("b", says("False", type))];

    expect(waitsFor(...others, member("e"))).toEqual(["b", "c", "d"]);
  });

  it("are those with no Node, whatever their conditions say", () => {
    expect(waitsFor(member("b", joining), member("c"))).toEqual(["b"]);
  });

  it("have nothing of etcd where the control plane does not manage it", () => {
    const owned = [member("a", external), member("b", external)];

    expect(notReadyForAnother(owned[0], CONTROL_PLANE, owned)).toEqual([]);
    expect(
      notReadyForAnother(owned[0], CONTROL_PLANE, [owned[0], says("Unknown", "SchedulerPodHealthy")(owned[1])]),
    ).toEqual(["b"]);
  });
});

describe("a deletion that the control plane holds (SPEC-0021, P7, F10)", () => {
  const waiting: Change = (machine) =>
    withCondition(goingSince(-60)(machine), "Deleting", { status: "True", reason: "WaitingForPreTerminateHook" });
  const lost = says("False", "EtcdMemberHealthy");
  const heldWith = (a: MachineObject, others: readonly MachineObject[], changes: Partial<MemberInput> = {}) =>
    heldByControlPlane(a, inputOf([a, ...others], changes));
  const hooks =
    (annotations: Record<string, string>): Change =>
    (machine) =>
      withMetadata(machine, { annotations });

  it("says what the members that stay lack, one that is not known too", () => {
    expect(heldWith(member("a", waiting), [member("b", lost), member("c")])).toEqual({
      answer: "etcd",
      proven: true,
      healthy: 1,
      members: 2,
      needed: 2,
      notHealthy: ["b"],
      notKnown: [],
    });
    expect(heldWith(member("a", waiting), [member("b", says("Unknown", "SchedulerPodHealthy"))])).toMatchObject({
      answer: "components",
      proven: false,
    });
    // It asks for the Pods first.
    expect(heldWith(member("a", waiting), [member("b", lost, says("Unknown", "SchedulerPodHealthy"))])).toMatchObject({
      answer: "components",
    });
  });

  it("counts the others that are going too", () => {
    expect(heldWith(member("a", waiting), [member("b", lost, goingSince(-30)), member("c")])).toMatchObject({
      answer: "etcd",
      members: 2,
      notHealthy: ["b"],
    });
  });

  it("is not there while the control plane is at another that is going: its hook off, or begun before", () => {
    const withAnother = (...changes: readonly Change[]) =>
      heldWith(member("a", waiting), [member("b", lost, ...changes), member("c")]);

    expect(withAnother(goingSince(-90))).toBeUndefined();
    expect(withAnother(goingSince(-30), hooks({}))).toBeUndefined();
    // The hook of one that is not going says nothing, and of two that began together the first by name comes first.
    expect(withAnother(hooks({}))).toBeDefined();
    expect(withAnother(goingSince(-60))).toBeDefined();
    expect(heldWith(member("b", waiting), [member("a", lost, goingSince(-60)), member("c")])).toBeUndefined();
  });

  it("is not there with the others healthy, nor for the last one, which goes with no check (F11)", () => {
    expect(heldWith(member("a", waiting), [member("b"), member("c")])).toBeUndefined();
    expect(heldWith(member("a", waiting), [])).toBeUndefined();
    expect(heldWith(member("a", waiting), [member("b", ownedByOther, lost)])).toBeUndefined();
  });

  it("is not there with the hook of another, with none, at another stage, nor for another provider", () => {
    const others = [member("b", lost), member("c")];
    const another = "pre-terminate.delete.hook.machine.cluster.x-k8s.io/backup";

    expect(heldWith(member("a", waiting, hooks({ [KCP_CLEANUP_HOOK]: "", [another]: "" })), others)).toBeUndefined();
    expect(heldWith(member("a", waiting, hooks({ [another]: "" })), others)).toBeUndefined();
    expect(heldWith(member("a", waiting, hooks({})), others)).toBeUndefined();
    // A hook before the drain is of another stage.
    expect(
      heldWith(
        member(
          "a",
          waiting,
          hooks({ [KCP_CLEANUP_HOOK]: "", "pre-drain.delete.hook.machine.cluster.x-k8s.io/backup": "" }),
        ),
        others,
      ),
    ).toBeDefined();
    expect(
      heldWith(
        member("a", waiting, (machine) => withCondition(machine, "Deleting", { reason: "DrainingNode" })),
        others,
      ),
    ).toBeUndefined();
    expect(
      heldWith(
        member("a", waiting, (machine) => withCondition(machine, "Deleting", { status: "False" })),
        others,
      ),
    ).toBeUndefined();
    expect(heldWith(member("a", waiting, ownedByOther), [member("b", ownedByOther, lost)])).toBeUndefined();
  });

  it("is not there while its Cluster is deleting, or an input is not read", () => {
    const others = [member("b", lost)];

    expect(heldWith(member("a", waiting), others, { cluster: going(CLUSTER) })).toBeUndefined();
    expect(heldWith(member("a", waiting), others, { machines: undefined })).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { controlPlaneRowOf, indexContext, listedControlPlanesOf, StatusMemo } from "./context";
import { memberResultsOf, memberStatusesOf } from "./control-plane-members";
import { memberCertificatesSection, remediationSection, rolloutSection } from "./control-plane-rollout";
import { CONTROL_PLANE_DETAIL_WORDS } from "./words";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../status/index";
import type { MessageLineView } from "./cluster-details";
import type { NodeStatus } from "./cluster-tree";
import type { MemberResult, MemberRows } from "./control-plane-members";
import type { ControlPlaneCertificates, ControlPlaneRemediation, ControlPlaneRollout } from "./control-plane-rollout";

// The cases of SPEC-0011, "Tests", "Unit", for the Rollout, the Remediation and the Certificates of a
// KubeadmControlPlane (P12), from the fixtures of SPEC-0002, and from copies of them for the states that no fixture
// holds, each with the line of Cluster API that it imitates.

interface Condition {
  type: string;
  status: string;
  reason?: string;
  message?: string;
  lastTransitionTime?: string;
}

interface Writable {
  apiVersion: string;
  kind: string;
  metadata: any;
  spec: any;
  status?: any;
}

type Change = (controlPlane: Writable, machines: Writable[], objects: Writable[]) => void;

interface Sections {
  readonly members: MemberRows<MemberResult>;
  readonly rollout: ControlPlaneRollout;
  readonly remediation: ControlPlaneRemediation;
  readonly certificates: ControlPlaneCertificates;
}

const KIND = "KubeadmControlPlane";
const MACHINE = "cluster.x-k8s.io/Machine";
const REMEDIATING = "control-plane-remediating";
const SINGLE = "control-plane-single";
const NAMES = {
  first: "freelens-capi-control-plane-remediating-r8m2q-c4w7d",
  second: "freelens-capi-control-plane-remediating-r8m2q-f2n9s",
  third: "freelens-capi-control-plane-remediating-r8m2q-v5j8k",
};
const SECOND = 1000;
const DAY = 86_400_000;

// The sets that hold a KubeadmControlPlane, found and never listed.
const WITH_ONE = STATES.filter((state) => fixtureSet(state).some(({ kind }) => kind === KIND));

function timeAt(offset: number): string {
  return new Date(CAPTURE + offset).toISOString().replace(".000Z", "Z");
}

// The Machines of a set whose controller is its KubeadmControlPlane, in the order of the files.
function machinesOf(objects: readonly Writable[]): Writable[] {
  const name = objects.find(({ kind }) => kind === KIND)?.metadata.name;

  return objects.filter(
    ({ kind, metadata }) =>
      kind === "Machine" &&
      (metadata.ownerReferences ?? []).some(
        (owner: { kind: string; name: string; controller?: boolean }) =>
          owner.controller === true && owner.kind === KIND && owner.name === name,
      ),
  );
}

// The objects of a set, changed by the case, which writes into a copy.
function setOf(state: string, change: Change = () => undefined): Writable[] {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];
  const controlPlane = objects.find(({ kind }) => kind === KIND);

  if (controlPlane === undefined) throw new Error(`No ${KIND} in ${state}`);
  change(controlPlane, machinesOf(objects), objects);
  return objects;
}

// The index of the context from the reads that the case gives.
function indexOf(objects: readonly Writable[], options: TreeSourceOptions = {}) {
  const { namespace, name } = objects.find(({ kind }) => kind === "Cluster")?.metadata;
  const source = treeSourceOf(objects as unknown as KubeObjectData[], {
    providers: READ_NO_DEPLOYMENT,
    cluster: { namespace, name },
    ...options,
  });

  return indexContext({ ...source.objects, clusters: source.clusters });
}

// The three sections, from the control plane as its own reads give it and the Machines as those of the case do.
function sectionsOf(
  objects: readonly Writable[],
  options: TreeSourceOptions = {},
  statusOf?: (node: string) => NodeStatus | undefined,
): Sections {
  const own = indexOf(objects);
  const listed = listedControlPlanesOf(own).find(({ kind }) => kind === KIND);

  if (listed === undefined) throw new Error(`No ${KIND} is listed`);

  const memo = new StatusMemo();
  const row = controlPlaneRowOf(own, listed, CAPTURE, memo);
  const members = memberResultsOf({ index: indexOf(objects, options), row, now: CAPTURE, memo, statusOf });

  return {
    members,
    rollout: rolloutSection(row, members, {
      now: CAPTURE,
      ahead: 0,
      cluster: row.cluster.state === "named" ? { object: row.cluster.object } : "not-found",
      clusterStatus: undefined,
    }),
    remediation: remediationSection(row, members),
    certificates: memberCertificatesSection(row, members, CAPTURE),
  };
}

function of(state: string, change?: Change, options?: TreeSourceOptions): Sections {
  return sectionsOf(setOf(state, change), options);
}

function rows<T>(read: MemberRows<T>): readonly T[] {
  if (read.state !== "read") throw new Error(`The members are ${read.state}`);
  return read.rows;
}

// The text of the lines of a message, those nested among them.
function textsOf(lines: readonly MessageLineView[]): string[] {
  return lines.flatMap(({ text, children }) => [text, ...textsOf(children)]);
}

// Writes a condition of an object in the place of the one of its type.
function write(object: Writable, condition: Condition): void {
  const conditions: Condition[] = object.status.conditions;

  object.status.conditions = [
    ...conditions.filter(({ type }) => type !== condition.type),
    { lastTransitionTime: timeAt(-60 * SECOND), reason: "", message: "", ...condition },
  ];
}

// A second member of the same control plane, a copy of its Machine.
function copyOf(machine: Writable, name: string, objects: Writable[]): Writable {
  const copy = structuredClone(machine);

  Object.assign(copy.metadata, { name, uid: `uid-of-${name}` });
  objects.push(copy);
  return copy;
}

describe("the members on every set that holds a KubeadmControlPlane (P12)", () => {
  it("is at least one set", () => {
    expect(WITH_ONE.length).toBeGreaterThan(0);
  });

  it.each(WITH_ONE)("of %s: a row of certificates for each Machine that it controls", (state) => {
    const objects = setOf(state);
    const names = rows(sectionsOf(objects).certificates.members).map(({ name }) => name);

    expect([...names].sort()).toEqual(
      machinesOf(objects)
        .map(({ metadata }) => metadata.name)
        .sort(),
    );
  });

  it.each(WITH_ONE)("of %s: not up to date are the Machines whose file says UpToDate False", (state) => {
    const objects = setOf(state);
    const outdated = machinesOf(objects).filter(({ status }) =>
      (status?.conditions ?? []).some((each: Condition) => each.type === "UpToDate" && each.status === "False"),
    );

    expect(
      rows(sectionsOf(objects).rollout.notUpToDate)
        .map(({ name }) => name)
        .sort(),
    ).toEqual(outdated.map(({ metadata }) => metadata.name).sort());
  });

  it("are the oldest first, then by name, one with no creation last", () => {
    const names = (created: Readonly<Record<string, string | undefined>>) =>
      rows(
        of(REMEDIATING, (_controlPlane, machines) => {
          for (const { metadata } of machines) {
            if (metadata.name in created) metadata.creationTimestamp = created[metadata.name];
          }
        }).members,
      ).map(({ name }) => name);

    expect(names({})).toEqual([NAMES.first, NAMES.second, NAMES.third]);
    expect(names({ [NAMES.first]: timeAt(-SECOND) })).toEqual([NAMES.second, NAMES.third, NAMES.first]);
    // The three of one second, written in the files in another order than that of their names.
    expect(
      rows(
        of(REMEDIATING, (_controlPlane, machines, objects) => {
          for (const { metadata } of machines) metadata.creationTimestamp = timeAt(-SECOND);
          objects.reverse();
        }).members,
      ).map(({ name }) => name),
    ).toEqual([NAMES.first, NAMES.second, NAMES.third]);
    expect(names({ [NAMES.first]: undefined })).toEqual([NAMES.second, NAMES.third, NAMES.first]);
  });

  it("are those of the owner references, and never of the labels", () => {
    const names = rows(
      of(REMEDIATING, (_controlPlane, machines) => {
        delete machines[0].metadata.ownerReferences;
        machines[1].metadata.labels = {};
      }).certificates.members,
    ).map(({ name }) => name);

    expect(names).toEqual([NAMES.second, NAMES.third]);
  });
});

describe("Rollout (The details, 6; P12)", () => {
  const strategyOf = (strategy: unknown) =>
    of("healthy", (controlPlane) => {
      controlPlane.spec.rollout = { strategy };
    }).rollout.strategy;

  it("shows the strategy as written, with its surge of 1, of 0, and as a text", () => {
    const tooltip = [CONTROL_PLANE_DETAIL_WORDS.maxSurgeNote];

    expect(of("healthy").rollout.strategy).toEqual({ type: "RollingUpdate", surge: { text: "max surge 1", tooltip } });
    expect(of(REMEDIATING).rollout.strategy.surge).toEqual({ text: "max surge 0", tooltip });
    // An IntOrString (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:600-627).
    expect(strategyOf({ type: "RollingUpdate", rollingUpdate: { maxSurge: "50%" } }).surge?.text).toBe("max surge 50%");
  });

  it("makes up no surge that is not set, which its tooltip says, and says none with no type", () => {
    expect(strategyOf({ type: "RollingUpdate" })).toEqual({
      type: "RollingUpdate",
      surge: { text: "max surge N/A", tooltip: ["not set", CONTROL_PLANE_DETAIL_WORDS.maxSurgeNote] },
    });
    for (const strategy of [undefined, { type: "", rollingUpdate: { maxSurge: 1 } }]) {
      expect(strategyOf(strategy)).toEqual({ type: undefined, surge: undefined });
    }
  });

  it("holds the instant of rollout.after, passed from that instant on, with the members created since, and no date while unset (SPEC-0020, P7)", () => {
    const after = (value: unknown) =>
      of("healthy", (controlPlane) => {
        controlPlane.spec.rollout.after = value;
      }).rollout.after;
    const written = (offset: number) => ({ state: "written", text: timeAt(offset) });

    expect(of("healthy").rollout.after).toMatchObject({ date: undefined, count: undefined, at: undefined });
    expect(of(REMEDIATING).rollout.after).toMatchObject({
      date: { time: written(-600 * SECOND), passed: true },
      count: "1 of 3 Machines created since",
      at: undefined,
    });
    expect(after(timeAt(SECOND))).toMatchObject({
      date: { time: written(SECOND), passed: false },
      count: undefined,
      at: CAPTURE + SECOND,
    });
    expect(after(timeAt(0))).toMatchObject({
      date: { time: written(0), passed: true },
      count: "0 of 1 Machine created since",
      at: undefined,
    });
    // Neither passed nor ahead: it is no time of the calendar.
    expect(after("2025-02-30T00:00:00Z")).toMatchObject({
      date: { time: { state: "unavailable" }, passed: false },
      at: undefined,
    });
  });

  it("offers the restart of its rollout, on the KubeadmControlPlane itself (SPEC-0020, P1, P2)", () => {
    expect(of("healthy").rollout.restarting).toMatchObject({
      state: "offered",
      object: { kind: "KubeadmControlPlane", cluster: "freelens-capi-healthy" },
      target: { group: "controlplane.cluster.x-k8s.io", resource: "kubeadmcontrolplanes" },
      from: null,
      facts: { machines: 1, made: 1, controlPlane: undefined },
    });
  });

  it("counts the Machines up to date of those desired, N/A in the place of a number that is not written, with why", () => {
    const upToDate = (count: unknown, replicas: unknown) =>
      of("healthy", (controlPlane) => {
        controlPlane.status.upToDateReplicas = count;
        controlPlane.spec.replicas = replicas;
      }).rollout.upToDate;

    const words = (text: string, ...why: string[]) => ({
      text,
      tooltip: [...why, CONTROL_PLANE_DETAIL_WORDS.upToDateNote],
    });

    expect(of(REMEDIATING).rollout.upToDate).toEqual(words("1 of 3 Machines"));
    expect(upToDate(0, 3)).toEqual(words("0 of 3 Machines"));
    expect(upToDate(2, 0)).toEqual(words("2 of 0 Machines"));
    expect(upToDate(undefined, 3)).toEqual(words("N/A of 3 Machines", "not written yet"));
    expect(upToDate(2, undefined)).toEqual(words("2 of N/A Machines", "not set"));
    expect(upToDate(undefined, undefined)).toEqual(words("N/A of N/A Machines", "not written yet", "not set"));
    expect(of("no-status", (controlPlane) => delete controlPlane.status).rollout.upToDate.text).toMatch(/^N\/A of /);
  });

  it("has a row for each member that is not up to date, the oldest first, with the lines of its message", () => {
    expect(rows(of(REMEDIATING).rollout.notUpToDate).map(({ lines, ...row }) => [row, textsOf(lines)])).toEqual([
      [
        { name: NAMES.first, mark: { word: "Not up to date", tone: "warning" } },
        ["KubeadmControlPlane spec.rolloutAfter expired"],
      ],
      [
        { name: NAMES.second, mark: { word: "Not up to date", tone: "warning" } },
        ["KubeadmControlPlane spec.rolloutAfter expired"],
      ],
    ]);
  });

  it("shows each of the five lines of the control plane (fact 8)", () => {
    // controlplane/kubeadm/pkg/filters.go:80-91, 146-171, each a line of the list that UpToDate writes.
    const five = [
      "Certificates will expire soon",
      "KubeadmControlPlane spec.rolloutAfter expired",
      "Version v1.36.0, v1.37.0 required",
      "KubeadmConfig is not up-to-date",
      "DevMachine is not up-to-date",
    ];
    const shown = (lines: readonly string[]) =>
      rows(
        of("healthy", (_controlPlane, [machine]) =>
          write(machine, {
            type: "UpToDate",
            status: "False",
            reason: "NotUpToDate",
            message: lines.map((line) => `* ${line}`).join("\n"),
          }),
        ).rollout.notUpToDate,
      ).map(({ lines: view }) => textsOf(view));

    for (const line of five) expect(shown([line])).toEqual([[line]]);
    expect(shown(five)).toEqual([five]);
  });

  it("marks a member that is updated in place Updating, and has no row for one up to date or with no condition", () => {
    const member = (condition: Omit<Condition, "type"> | undefined) =>
      rows(
        of("healthy", (_controlPlane, [machine]) => {
          if (condition !== undefined) write(machine, { type: "UpToDate", ...condition });
          else {
            machine.status.conditions = machine.status.conditions.filter(({ type }: Condition) => type !== "UpToDate");
          }
        }).rollout.notUpToDate,
      ).map(({ mark }) => mark);

    expect(member({ status: "False", reason: "Updating" })).toEqual([{ word: "Updating", tone: "info" }]);
    expect(member({ status: "True", reason: "UpToDate" })).toEqual([]);
    expect(member({ status: "Unknown", reason: "InternalError" })).toEqual([]);
    expect(member(undefined)).toEqual([]);
  });
});

describe("Remediation (The details, 7; P12)", () => {
  const settings = (remediation: unknown) => {
    const { maxRetry, periods } = of("healthy", (controlPlane) => {
      controlPlane.spec.remediation = remediation;
    }).remediation;

    return [maxRetry, periods.retry, periods.minHealthy];
  };

  it("shows each setting as written, 0 among them", () => {
    expect(settings({ maxRetry: 3, retryPeriodSeconds: 600, minHealthyPeriodSeconds: 7200 })).toEqual(["3", 600, 7200]);
    expect(settings({ maxRetry: 0, retryPeriodSeconds: 0, minHealthyPeriodSeconds: 0 })).toEqual(["0", 0, 0]);
    expect(of(REMEDIATING).remediation.periods).toEqual({ retry: 600, minHealthy: undefined });
  });

  it("says that the retries have no bound when they are not set, and leaves the periods unset", () => {
    expect(settings(undefined)).toEqual(["no bound", undefined, undefined]);
    expect(settings({})).toEqual(["no bound", undefined, undefined]);
    expect(of("healthy").remediation.maxRetry).toBe("no bound");
  });

  it("shows the last remediation with its retries: none for 0, their number, nothing when not written", () => {
    const retry = (retryCount: unknown) =>
      of(REMEDIATING, (controlPlane) => {
        controlPlane.status.lastRemediation.retryCount = retryCount;
      }).remediation.last?.retry;

    expect(of(REMEDIATING).remediation.last).toEqual({
      machine: "freelens-capi-control-plane-remediating-r8m2q-h3p6z",
      member: false,
      time: { state: "written", text: "2025-12-31T23:50:30Z" },
      retry: "no retry",
    });
    expect(retry(1)).toBe("retry 1");
    expect(retry(undefined)).toBeUndefined();
    expect(retry("2")).toBeUndefined();
  });

  it("knows whether the Machine last remediated is still a member, and shows none while the status holds none", () => {
    const last = (lastRemediation: unknown, options?: TreeSourceOptions) =>
      of(
        REMEDIATING,
        (controlPlane) => {
          controlPlane.status.lastRemediation = lastRemediation;
        },
        options,
      ).remediation.last;

    expect(last({ machine: NAMES.third })).toEqual({
      machine: NAMES.third,
      member: true,
      time: undefined,
      retry: undefined,
    });
    expect(last({ machine: NAMES.third }, { pending: [MACHINE] })).toMatchObject({ member: false });
    expect(last(undefined)).toBeUndefined();
    expect(last({ machine: "", retryCount: 0 })).toBeUndefined();
    expect(of(SINGLE).remediation.last).toBeUndefined();
  });

  // The rows of the members whose remediation is pending: name, reason, state, message.
  const pendingOf = (sections: Sections) =>
    rows(sections.remediation.pending).map(({ name, reason, state, lines }) => [name, reason, state, textsOf(lines)]);
  // The verdict of the check beside which a remediation is pending (SPEC-0003, P21).
  const FAILED_CHECK = { type: "HealthCheckSucceeded", status: "False", reason: "UnhealthyNode" };
  // The Machine of healthy with its `OwnerRemediated`, as the reason and the message give it, and its check failed.
  const remediated = (condition: Omit<Condition, "type">, change?: (machine: Writable) => void) =>
    rows(
      of("healthy", (_controlPlane, [machine]) => {
        write(machine, FAILED_CHECK);
        write(machine, { type: "OwnerRemediated", ...condition });
        change?.(machine);
      }).remediation.pending,
    ).map(({ reason, state, lines }) => [reason, state, textsOf(lines)]);

  it("has a row for each member whose OwnerRemediated is present, with the state that the model gives", () => {
    expect(pendingOf(of(REMEDIATING))).toEqual([
      [
        NAMES.third,
        "RemediationDeferred",
        { word: "Progressing", tone: "info" },
        [
          "KubeadmControlPlane can't remediate this machine because the operation already failed in the latest 10m0s (RetryPeriodSeconds)",
        ],
      ],
    ]);
    expect(pendingOf(of(SINGLE)).map(([, ...row]) => row)).toEqual([
      [
        "CannotBeRemediated",
        { word: "Blocked", tone: "warning" },
        ["KubeadmControlPlane can't remediate if current replicas are less or equal to 1"],
      ],
    ]);
    expect(pendingOf(of("healthy"))).toEqual([]);
  });

  it("reads the state from the model, and never from the reason (SPEC-0003, P21)", () => {
    const removal = "Machine won't be remediated because it is pending removal due to rollout";

    // core/reconcilers/machineset/machineset_controller.go:1680-1692: that text is no stop.
    expect(remediated({ status: "False", reason: "CannotBeRemediated", message: removal })).toEqual([
      ["CannotBeRemediated", { word: "Progressing", tone: "info" }, [removal]],
    ]);
    // core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:547-552: the health check wrote it.
    expect(
      remediated({ status: "False", reason: "WaitingForRemediation", message: "Waiting for remediation" }),
    ).toEqual([["WaitingForRemediation", { word: "Progressing", tone: "info" }, ["Waiting for remediation"]]]);
    expect(remediated({ status: "False", reason: "SomeNewReason" })).toEqual([
      ["SomeNewReason", { word: "Unknown", tone: "vague" }, []],
    ]);
    // controlplane/kubeadm/reconcilers/kubeadmcontrolplane/remediation.go:361-366, once the Machine is deleted, and
    // :343-348, when its deletion failed.
    expect(remediated({ status: "False", reason: "MachineDeleting", message: "Machine is deleting" })).toEqual([
      ["MachineDeleting", { word: "Progressing", tone: "info" }, ["Machine is deleting"]],
    ]);
    expect(
      remediated({ status: "False", reason: "InternalError", message: "Please check controller logs for errors" }),
    ).toEqual([["InternalError", { word: "Unknown", tone: "vague" }, ["Please check controller logs for errors"]]]);
    // Present is enough, with any status, and a reason that is not written is none.
    expect(remediated({ status: "True" }).map(([reason]) => reason)).toEqual([undefined]);
  });

  it("gives no state to a member that passes its check again, whose condition its owner has still to remove", () => {
    expect(
      remediated({ status: "False", reason: "WaitingForRemediation" }, (machine) =>
        write(machine, { type: "HealthCheckSucceeded", status: "True", reason: "HealthCheckSucceeded" }),
      ),
    ).toEqual([["WaitingForRemediation", undefined, []]]);
  });

  it("gives no state to a member that its remediation is deleting, whose one activity is its deletion", () => {
    expect(
      remediated({ status: "False", reason: "MachineDeleting", message: "Machine is deleting" }, (machine) => {
        machine.metadata.deletionTimestamp = timeAt(-10 * SECOND);
      }),
    ).toEqual([["MachineDeleting", undefined, ["Machine is deleting"]]]);
  });

  it("has no row for a member that another controller remediates", () => {
    const { remediation, members } = of("healthy", (_controlPlane, [machine]) => {
      write(machine, FAILED_CHECK);
      write(machine, { type: "ExternallyRemediated", status: "False", reason: "WaitingForRemediation" });
    });

    // The model says that it is Remediating, from the other condition.
    expect(JSON.stringify(rows(members)[0].result.status.activities)).toContain("Remediating");
    expect(rows(remediation.pending)).toEqual([]);
  });

  it("waits for a result that still loads, and takes that of the tree when it gives one", () => {
    const objects = setOf(REMEDIATING);
    const { status, pending } = rows(sectionsOf(objects).members)[2].result;
    const own: NodeStatus = { status, context: { now: CAPTURE }, key: "of-the-node", pending };
    const stateBy = (statusOf: (node: string) => NodeStatus | undefined) =>
      rows(sectionsOf(objects, {}, statusOf).remediation.pending).map(({ state }) => state);
    const asked: string[] = [];

    expect(stateBy(() => ({ ...own, pending: true }))).toEqual(["pending"]);
    expect(stateBy(() => ({ ...own, status: { ...own.status, activities: { state: "none" } } }))).toEqual([undefined]);
    expect(
      stateBy((node) => {
        asked.push(node);
        return undefined;
      }),
    ).toEqual([{ word: "Progressing", tone: "info" }]);
    expect(asked).toEqual([NAMES.first, NAMES.second, NAMES.third].map((name) => `cluster.x-k8s.io/Machine/${name}`));
  });
});

describe("Certificates (The details, 9; P12)", () => {
  const rowsOf = ({ certificates }: Sections) =>
    rows(certificates.members).map(({ name, certificates: { expiresAt, tone } }) => [
      name,
      expiresAt?.state === "written" ? expiresAt.text : expiresAt?.state,
      tone,
    ]);

  it("shows the threshold, and the member that expired before the one inside the threshold", () => {
    const sections = of("machine-states");

    expect(sections.certificates.threshold).toEqual({ state: "days", days: 30 });
    expect(rowsOf(sections)).toEqual([
      ["freelens-capi-machine-states-x7k2p-x5pdq", "2025-12-30T00:00:00Z", "error"],
      ["freelens-capi-machine-states-x7k2p-s2dzf", "2026-01-21T00:00:00Z", "warning"],
    ]);
  });

  it("says that no threshold is set, and gives the members no tone then", () => {
    const sections = of(REMEDIATING);

    expect(sections.certificates.threshold).toEqual({ state: "none" });
    expect(rowsOf(sections)).toEqual([
      [NAMES.first, "2026-12-31T23:38:48Z", undefined],
      [NAMES.second, "2026-12-31T23:39:47Z", undefined],
      [NAMES.third, "2026-12-31T23:51:16Z", undefined],
    ]);
  });

  it("sorts by the expiry, a member with no valid date last, then by name", () => {
    const dates = (...written: (string | undefined)[]) =>
      rowsOf(
        of(REMEDIATING, (_controlPlane, machines) =>
          machines.forEach(({ status }, at) => {
            status.certificatesExpiryDate = written[at];
          }),
        ),
      ).map(([name]) => name);

    expect(dates(undefined, timeAt(2 * DAY), timeAt(DAY))).toEqual([NAMES.third, NAMES.second, NAMES.first]);
    expect(dates("soon", timeAt(DAY), undefined)).toEqual([NAMES.second, NAMES.first, NAMES.third]);
    // One instant for two, of which the later by name is the older Machine.
    expect(
      rowsOf(
        of(REMEDIATING, (_controlPlane, machines) => {
          for (const { status } of machines) status.certificatesExpiryDate = timeAt(DAY);
          machines[0].metadata.creationTimestamp = timeAt(-SECOND);
        }),
      ).map(([name]) => name),
    ).toEqual([NAMES.first, NAMES.second, NAMES.third]);
  });

  it("has a row for a member with no label of its role", () => {
    const sections = of("healthy", (_controlPlane, [machine], objects) => {
      copyOf(machine, "another-member", objects).metadata.labels = {};
    });

    expect(rowsOf(sections).map(([name]) => name)).toEqual(["another-member", "freelens-capi-healthy-d2lgq-zqlcx"]);
  });
});

describe("the members that the view did not read (States, Restricted)", () => {
  const REFUSED = { refused: true, message: 'forbidden: User "reader" cannot list resource "machines"' };
  const FAILED = { refused: false, message: "the server could not answer" };
  const PERMISSION = "get, list and watch on machines of cluster.x-k8s.io";
  const KIND_NOT_READ = "Not read. Its kind could not be read in the namespace of the Cluster.";
  const OUTSIDE = "Not read. The Machines of this namespace are not read: it is not selected in the namespace filter.";

  it.each([
    ["loading", { pending: [MACHINE] }, { state: "pending" }],
    [
      "refused",
      { failures: { [MACHINE]: [REFUSED] } },
      { state: "not-read", why: KIND_NOT_READ, messages: [REFUSED.message], permission: PERMISSION },
    ],
    [
      "held by another failure",
      { failures: { [MACHINE]: [FAILED] } },
      { state: "not-read", why: KIND_NOT_READ, messages: [FAILED.message], permission: undefined },
    ],
    [
      "outside the filter",
      { filter: ["other"], namespaces: ["other"] },
      { state: "not-read", why: OUTSIDE, messages: [], permission: undefined },
    ],
  ])("%s: each of the three sections says so, and keeps what the control plane holds", (_name, options, said) => {
    const { members, rollout, remediation, certificates } = of(REMEDIATING, undefined, options);
    const read = of(REMEDIATING);

    expect(members).toEqual(said);
    // No count is made of the Machines that were not read, and the restart says no number of them (SPEC-0020, P5, P7).
    expect(rollout).toEqual({
      ...read.rollout,
      after: { ...read.rollout.after, count: undefined },
      restarting: {
        ...read.rollout.restarting,
        counted: undefined,
        facts: expect.objectContaining({ machines: undefined, made: undefined }),
      },
      notUpToDate: said,
    });
    expect(remediation).toEqual({ ...read.remediation, pending: said });
    expect(certificates).toEqual({ ...read.certificates, members: said });
    expect(memberStatusesOf(members)).toEqual([]);
  });

  it("are none where the cluster serves no Machines", () => {
    expect(of(REMEDIATING, undefined, { notServed: [MACHINE] }).members).toEqual({ state: "read", rows: [] });
  });

  it("give the results of the model once they are read", () => {
    const { members } = of(REMEDIATING);

    expect(memberStatusesOf(members)).toEqual(rows(members).map(({ result }) => result.status));
    expect(memberStatusesOf(members).map(({ object }) => object.name)).toEqual(Object.values(NAMES));
  });
});

describe("fields of a wrong type", () => {
  it.each([["a text"], [7], [[]], [null], [{ any: null }]])("never throw, nor show as a value: %j", (wrong) => {
    const { rollout, remediation, certificates } = of("healthy", (controlPlane, [machine]) => {
      Object.assign(controlPlane.spec, { rollout: wrong, remediation: wrong });
      controlPlane.status.lastRemediation = wrong;
      machine.metadata.creationTimestamp = wrong;
      Object.assign(machine.status, { conditions: wrong, nodeRef: wrong });
      delete machine.status.certificatesExpiryDate;
    });

    expect(rollout).toMatchObject({ strategy: { type: undefined, surge: undefined }, after: { date: undefined } });
    expect(rows(rollout.notUpToDate)).toEqual([]);
    expect(remediation).toMatchObject({
      maxRetry: "no bound",
      periods: { retry: undefined, minHealthy: undefined },
      last: undefined,
    });
    expect(rows(remediation.pending)).toEqual([]);
    expect(certificates.threshold).toEqual({ state: "none" });
    expect(rows(certificates.members)).toHaveLength(1);
  });

  it("never throw one level down", () => {
    const wrong = { any: null };
    const sections = of("healthy", (controlPlane, [machine]) => {
      controlPlane.spec.replicas = "3";
      controlPlane.spec.rollout = { after: wrong, before: "text", strategy: { type: 1, rollingUpdate: "text" } };
      controlPlane.spec.remediation = { maxRetry: wrong, retryPeriodSeconds: "600", minHealthyPeriodSeconds: -1 };
      controlPlane.status.lastRemediation = { machine: wrong, time: wrong, retryCount: wrong };
      machine.status.certificatesExpiryDate = wrong;
    });

    expect(sections.rollout).toMatchObject({
      strategy: { type: undefined, surge: undefined },
      after: { date: { time: { state: "unavailable" }, passed: false } },
      upToDate: { text: "1 of N/A Machines" },
    });
    expect(sections.remediation).toMatchObject({
      maxRetry: "no bound",
      periods: { retry: undefined, minHealthy: undefined },
      last: undefined,
    });
    expect(rows(sections.certificates.members)[0].certificates.expiresAt).toEqual({ state: "unavailable" });
  });
});

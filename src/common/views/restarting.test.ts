import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { controlPlaneRowOf, indexContext, listedControlPlanesOf, machineDeploymentRowOf, StatusMemo } from "./context";
import { controlPlaneDetailsOf } from "./control-plane-details";
import { machineDeploymentDetailsOf } from "./machine-deployment-details";
import {
  createdSince,
  dateSetByOf,
  goneRestart,
  machinesOfMembers,
  machinesOfSets,
  restartFrom,
  restartOf,
  restartPlanOf,
  rolloutAfterRowOf,
  strategyOf,
} from "./restarting";
import { jsonPatchOf, SERVER_NOW } from "./write-requests";

import type { KubeObjectData, MachineDeploymentObject, ObjectStatus } from "../status/index";
import type { DeploymentSetRow, MachineClusterInput } from "./context";
import type { MemberResult } from "./control-plane-members";
import type { DateSetBy, Restart, RestartedKind, RestartedMachine, RestartedMachines, RestartRow } from "./restarting";

// The cases of SPEC-0020, U1: each row of the tables "What is written", "When it is off", "What the confirmation says"
// and "The row", with both kinds.

const MD = "MachineDeployment";
const KCP = "KubeadmControlPlane";
const NOW = Date.parse("2026-01-01T00:10:00Z");
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DATE = "2026-01-01T00:09:00Z";
const TOPOLOGY = "topology.cluster.x-k8s.io";
const at = (instant: number) => new Date(instant).toISOString().replace(".000Z", "Z");

interface Changes {
  readonly spec?: object;
  readonly metadata?: object;
  readonly status?: object;
}

const deployment = ({ spec, metadata }: Changes = {}) =>
  ({
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: MD,
    metadata: { namespace: "some-namespace", name: "some-md", uid: "of-md", ...metadata },
    spec: { clusterName: "some-cluster", replicas: 3, template: { spec: { version: "v1.36.0" } }, ...spec },
  }) as unknown as KubeObjectData;
const plane = ({ spec, metadata, status }: Changes = {}) =>
  ({
    apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
    kind: KCP,
    metadata: { namespace: "some-namespace", name: "some-cp", uid: "of-cp", ...metadata },
    spec: { replicas: 3, version: "v1.36.0", ...spec },
    status,
  }) as unknown as KubeObjectData;
const objectOf = (kind: RestartedKind, changes?: Changes) => (kind === MD ? deployment(changes) : plane(changes));
const KINDS = [[MD], [KCP]] as const;

const clusterOf = (topology?: object, metadata: object = {}, status: object = {}) =>
  ({
    object: {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: { namespace: "some-namespace", name: "some-cluster", uid: "of-cluster", ...metadata },
      spec: { topology },
      status,
    },
  }) as unknown as Extract<MachineClusterInput, object>;
const CLUSTER = clusterOf();

// The labels of an object that a topology owns, of its entry of that name.
const labelsOf = (kind: RestartedKind, name = "md-0") => ({
  [`${TOPOLOGY}/owned`]: "",
  ...(kind === MD ? { [`${TOPOLOGY}/deployment-name`]: name } : {}),
});
// The entry of the kind in the topology, after another of its list.
const topologyOf = (kind: RestartedKind, entry: object, metadata: object = {}, status: object = {}) =>
  clusterOf(
    kind === MD
      ? {
          workers: {
            machineDeployments: [
              { name: "other", rollout: { after: DATE } },
              { name: "md-0", ...entry },
            ],
          },
        }
      : { controlPlane: entry },
    metadata,
    status,
  );
const dated = (after: string) => ({ rollout: { after } });

const statusOf = (activities: readonly string[] = [], health = "Healthy") =>
  ({
    health: { health },
    activities: { state: "read", activities: activities.map((name) => ({ name, state: "Progressing" })) },
  }) as unknown as ObjectStatus;

// The control plane of a MachineDeployment, as its view read it: at a version, which it has reported or not.
const planeOf = (version: string, activities: readonly string[] = [], status: object = { version }) => ({
  object: plane({ spec: { version }, status }),
  status: statusOf(activities, "Degraded"),
});

const machine = (changes: Partial<RestartedMachine> = {}): RestartedMachine => ({
  created: NOW - 60 * MINUTE,
  deleting: false,
  isNew: false,
  ...changes,
});
const three = [machine(), machine(), machine()];

interface Case extends Changes {
  readonly row?: Partial<RestartRow>;
  readonly cluster?: MachineClusterInput;
  readonly machines?: RestartedMachines;
  readonly now?: number;
}

function restart(kind: RestartedKind, { row, cluster = CLUSTER, machines = three, now = NOW, ...changes }: Case = {}) {
  return restartOf(
    objectOf(kind, changes),
    { kind, status: statusOf(), setBy: { by: "nobody" }, clusterStatus: undefined, controlPlane: undefined, ...row },
    cluster,
    machines,
    now,
  );
}

function offered(value: Restart): Extract<Restart, { readonly state: "offered" }> {
  if (value.state !== "offered") throw new Error(`The restart is ${JSON.stringify(value)}`);
  return value;
}

// An object of a topology that sets its date, DATE where the case has no Cluster of its own; who sets it is told by the
// code from the same Cluster, as the views do.
function owned(
  kind: RestartedKind,
  { cluster = topologyOf(kind, dated(DATE)), metadata, row, ...given }: Case = {},
): Case {
  const labelled = { ...metadata, labels: labelsOf(kind) };

  return {
    ...given,
    cluster,
    metadata: labelled,
    row: { setBy: dateSetByOf(objectOf(kind, { metadata: labelled }), kind, cluster), ...row },
  };
}

const whyOf = (value: Restart) => (value.state === "off" ? value.why : value.state);
const planOf = (kind: RestartedKind, given?: Case, clock: "server" | "computer" = "server") =>
  restartPlanOf(offered(restart(kind, given)), clock);

describe("who sets the date (P2, What is written)", () => {
  const owned = (kind: RestartedKind, changes: Changes = {}, name = "md-0") =>
    objectOf(kind, { ...changes, metadata: { ...changes.metadata, labels: labelsOf(kind, name) } });

  describe.each(KINDS)("of a %s", (kind) => {
    it("is nobody with no topology, whatever its Cluster", () => {
      for (const cluster of [
        CLUSTER,
        topologyOf(kind, { rollout: { after: DATE } }),
        "pending",
        "not-found",
      ] as const) {
        expect(dateSetByOf(objectOf(kind), kind, cluster)).toEqual({ by: "nobody" });
      }
    });

    it("is not known while its Cluster loads, or was not read", () => {
      expect(dateSetByOf(owned(kind), kind, "pending")).toEqual({ by: "loading" });
      for (const cluster of ["not-found", "not-served", "held"] as const) {
        expect(dateSetByOf(owned(kind), kind, cluster)).toEqual({ by: "not-read" });
      }
    });

    it("is not known of a Cluster with no topology", () => {
      expect(dateSetByOf(owned(kind), kind, CLUSTER)).toEqual({ by: "no-entry" });
    });

    it("is the topology whose entry has a date, as written, and nobody there with none", () => {
      expect(dateSetByOf(owned(kind), kind, topologyOf(kind, { rollout: { after: DATE } }))).toEqual({
        by: "topology",
        after: DATE,
      });
      for (const entry of [
        {},
        { rollout: {} },
        { rollout: { after: null } },
        { rollout: { after: "" } },
        { rollout: { after: 1 } },
        { rollout: { strategy: {} } },
      ]) {
        expect(dateSetByOf(owned(kind), kind, topologyOf(kind, entry))).toEqual({ by: "unset-topology" });
      }
    });
  });

  it("finds the entry of a MachineDeployment by its name, wherever it is in the list", () => {
    const entries = [{ name: "other", rollout: { after: DATE } }, { name: "md-0" }];

    for (const machineDeployments of [entries, [...entries].reverse()]) {
      const cluster = clusterOf({ workers: { machineDeployments } });

      expect(dateSetByOf(owned(MD), MD, cluster)).toEqual({ by: "unset-topology" });
      expect(dateSetByOf(owned(MD, {}, "other"), MD, cluster)).toEqual({ by: "topology", after: DATE });
      expect(dateSetByOf(owned(MD, {}, "gone"), MD, cluster)).toEqual({ by: "no-entry" });
    }
    expect(
      dateSetByOf(deployment({ metadata: { labels: { [`${TOPOLOGY}/owned`]: "" } } }), MD, topologyOf(MD, {})),
    ).toEqual({ by: "no-entry" });
  });

  it("is the class of a control plane whose date capi-topology holds while the topology sets none (F7)", () => {
    const held = (manager: string): Changes => ({
      metadata: { managedFields: [{ manager, fieldsV1: { "f:spec": { "f:rollout": { "f:after": {} } } } }] },
    });

    expect(dateSetByOf(owned(KCP, held("capi-topology")), KCP, topologyOf(KCP, {}))).toEqual({ by: "class" });
    expect(dateSetByOf(owned(KCP, held("clusterctl")), KCP, topologyOf(KCP, {}))).toEqual({ by: "unset-topology" });
    expect(dateSetByOf(owned(KCP, held("capi-topology")), KCP, topologyOf(KCP, { rollout: { after: DATE } }))).toEqual({
      by: "topology",
      after: DATE,
    });
    // A MachineDeployment has the date of its own entry alone.
    expect(dateSetByOf(owned(MD, held("capi-topology")), MD, topologyOf(MD, {}))).toEqual({ by: "unset-topology" });
  });
});

describe("the Machines of the object (F2)", () => {
  const named = (name: string, metadata: object = {}) => ({ metadata: { name, ...metadata } }) as never;
  const setOf = (revision: string, created: string, machines: unknown) =>
    ({
      set: named("set", {
        creationTimestamp: created,
        annotations: { "machinedeployment.clusters.x-k8s.io/revision": revision },
      }),
      machines,
    }) as unknown as DeploymentSetRow;
  const current = deployment({
    metadata: { annotations: { "machinedeployment.clusters.x-k8s.io/revision": "2" } },
  });
  const after = Date.parse(DATE);

  it("are those of the MachineSets, each with the creation of its MachineSet, new under the current one", () => {
    const machines = machinesOfSets(
      [
        setOf("2", DATE, [named("a", { creationTimestamp: "2026-01-01T00:09:05Z" })]),
        // Made after the date by a MachineSet that is older than it: it is old, and is replaced.
        setOf("1", at(after - SECOND), [
          named("b", { creationTimestamp: "2026-01-01T00:09:30Z" }),
          named("c", { deletionTimestamp: DATE }),
        ]),
      ],
      current,
    );

    expect(machines).toEqual([
      { created: after, deleting: false, isNew: true },
      { created: after - SECOND, deleting: false, isNew: false },
      { created: after - SECOND, deleting: true, isNew: false },
    ]);
    expect(createdSince(machines as readonly RestartedMachine[], after)).toBe(1);
  });

  it("load, or are not read, as a whole", () => {
    const read = setOf("2", DATE, [named("a")]);

    expect(machinesOfSets("pending", current)).toBe("pending");
    expect(machinesOfSets("held", current)).toBe("not-read");
    expect(machinesOfSets([read, setOf("1", DATE, "pending")], current)).toBe("pending");
    expect(machinesOfSets([read, setOf("1", DATE, "held")], current)).toBe("not-read");
    expect(machinesOfSets([setOf("1", DATE, "pending"), setOf("1", DATE, "held")], current)).toBe("not-read");
    expect(machinesOfSets([], current)).toEqual([]);
  });

  it("are the members of a control plane, each with its own creation, new while UpToDate is True", () => {
    const member = (upToDate?: string, metadata: object = {}) =>
      ({
        machine: named("a", { creationTimestamp: DATE, ...metadata }),
        conditions: {
          state: "read",
          conditions: upToDate === undefined ? [] : [{ type: "UpToDate", status: upToDate }],
        },
      }) as unknown as MemberResult;

    expect(
      machinesOfMembers({
        state: "read",
        rows: [
          member("True"),
          member("False"),
          member("Unknown"),
          member(undefined, { deletionTimestamp: DATE, creationTimestamp: undefined }),
        ],
      }),
    ).toEqual([
      { created: after, deleting: false, isNew: true },
      { created: after, deleting: false, isNew: false },
      { created: after, deleting: false, isNew: false },
      { created: undefined, deleting: true, isNew: false },
    ]);
    expect(machinesOfMembers({ state: "pending" })).toBe("pending");
    expect(machinesOfMembers({ state: "not-read", why: "", messages: [], permission: undefined })).toBe("not-read");
  });

  it("are counted from the second of the date on, those that are deleting and those with no creation left out", () => {
    expect(
      createdSince(
        [
          machine({ created: after }),
          machine({ created: after + SECOND }),
          machine({ created: after - SECOND }),
          machine({ created: after + SECOND, deleting: true }),
          machine({ created: undefined }),
        ],
        after,
      ),
    ).toBe(2);
  });
});

describe("the strategy, resolved (F9, F10)", () => {
  const of = (rollingUpdate: object | undefined, replicas: number | undefined = 3, type = "RollingUpdate") =>
    strategyOf(deployment({ spec: { replicas, rollout: { strategy: { type, rollingUpdate } } } }), MD);
  const rolling = (surge: number, unavailable: number) => ({ type: "rolling", surge, unavailable });

  it("of a MachineDeployment has the numbers as written, and 1 and 0 where they are not", () => {
    expect(of({ maxSurge: 2, maxUnavailable: 1 })).toEqual(rolling(2, 1));
    expect(of({})).toEqual(rolling(1, 0));
    expect(of(undefined)).toEqual(rolling(1, 0));
    expect(strategyOf(deployment(), MD)).toEqual(rolling(1, 0));
  });

  it("rounds a percentage up for the surge and down for the unavailable", () => {
    expect(of({ maxSurge: "25%", maxUnavailable: "25%" }, 2)).toEqual(rolling(1, 0));
    expect(of({ maxSurge: "50%", maxUnavailable: "50%" }, 3)).toEqual(rolling(2, 1));
  });

  it("takes one away where both come to 0, and never more than the replicas", () => {
    expect(of({ maxSurge: "0%", maxUnavailable: "30%" })).toEqual(rolling(0, 1));
    expect(of({ maxSurge: 0, maxUnavailable: 0 })).toEqual(rolling(0, 1));
    expect(of({ maxSurge: 0, maxUnavailable: 5 })).toEqual(rolling(0, 3));
  });

  it("is on deletion under OnDelete, whatever its numbers", () => {
    expect(of({ maxSurge: 1 }, 3, "OnDelete")).toEqual({ type: "on-delete" });
  });

  it("of a control plane has its surge, 1 where it is not written, and one fewer with none", () => {
    const planeOf = (maxSurge?: number) =>
      strategyOf(plane({ spec: { rollout: { strategy: { rollingUpdate: { maxSurge } } } } }), KCP);

    expect(planeOf()).toEqual(rolling(1, 0));
    expect(planeOf(1)).toEqual(rolling(1, 0));
    expect(planeOf(0)).toEqual(rolling(0, 1));
  });
});

describe.each(KINDS)("the restart of a %s (P1, P2)", (kind) => {
  it("is offered on the object itself, with the date that it has as written", () => {
    expect(restart(kind)).toMatchObject({
      state: "offered",
      object: { kind, namespace: "some-namespace", name: kind === MD ? "some-md" : "some-cp", cluster: "some-cluster" },
      target: {
        group: kind === MD ? "cluster.x-k8s.io" : "controlplane.cluster.x-k8s.io",
        version: "v1beta2",
        resource: kind === MD ? "machinedeployments" : "kubeadmcontrolplanes",
        kind,
        uid: kind === MD ? "of-md" : "of-cp",
      },
      from: null,
    });
    // Never parsed and written again.
    const after = "2025-12-31T23:09:00.5+01:00";

    expect(offered(restart(kind, { spec: { rollout: { after } } })).from).toBe(after);
  });

  it("has no member of a topology where none sets the date", () => {
    for (const given of [{}, owned(kind, { cluster: topologyOf(kind, {}) })]) {
      const value = offered(restart(kind, given));

      expect([Object.keys(value).includes("place"), Object.keys(value.facts).includes("topology")]).toEqual([
        false,
        false,
      ]);
    }
  });

  it("is off and gone once the object left, whatever it was", () => {
    const why = `The ${kind} is not there any more.`;

    for (const was of [restart(kind), restart(kind, { row: { status: statusOf(["Paused"]) } })]) {
      expect(goneRestart(was)).toMatchObject({ state: "off", object: { kind }, why, gone: true });
    }
  });

  // In the order of the table: each case holds with every one after it.
  const ahead = at(NOW + SECOND);
  const CASES: readonly (readonly [string, Case, string])[] = [
    ["is deleting", { metadata: { deletionTimestamp: DATE } }, "It is being deleted."],
    ["has a Cluster that is loading", { row: { setBy: { by: "loading" } } }, "Its Cluster is still loading."],
    [
      "has a Cluster that was not read",
      { row: { setBy: { by: "not-read" } } },
      "Its Cluster was not read, so who sets this date is not known.",
    ],
    ["has no entry", { row: { setBy: { by: "no-entry" } } }, "The topology of its Cluster has no entry for it."],
    [
      "has the date of the class",
      { row: { setBy: { by: "class" } } },
      "The class of its Cluster sets this date, and would put it back. Set controlPlane.rollout.after once in the topology of the Cluster, and it can be restarted from here.",
    ],
    [
      "is paused",
      { row: { status: statusOf(["Paused"]) } },
      "It is paused, by itself or with its Cluster. End the pause first: a restart asked now would start by itself then.",
    ],
    ...(kind === MD
      ? ([
          [
            "has its rollouts paused",
            { spec: { paused: true } },
            "Its rollouts are paused. Resume them first: a restart asked now would start by itself then.",
          ],
        ] as const)
      : []),
    [
      "has the date of a topology that is paused",
      owned(kind, { row: { clusterStatus: statusOf(["Paused"]) } }),
      "The topology of its Cluster is paused. End the pause first: a restart asked now would start by itself then.",
    ],
    ["has a date ahead", { spec: { rollout: { after: ahead } } }, `A rollout is already set to start at ${ahead}.`],
    ["has no Machine", { machines: [] }, "There is no Machine to replace."],
  ];

  it.each(CASES)("is off when it %s", (_name, given, why) => {
    expect(restart(kind, given)).toEqual({ state: "off", object: expect.objectContaining({ kind }), why, gone: false });
  });

  it("says of two cases the first of the table", () => {
    for (const [index, [name, given, why]] of CASES.entries()) {
      for (const [, next] of CASES.slice(index + 1)) {
        const both: Case = {
          ...next,
          ...given,
          spec: { ...next.spec, ...given.spec },
          row: { ...next.row, ...given.row },
        };

        expect(whyOf(restart(kind, both)), name).toBe(why);
      }
    }
  });

  it("is off with its Cluster deleting", () => {
    expect(whyOf(restart(kind, { cluster: clusterOf(undefined, { deletionTimestamp: DATE }) }))).toBe(
      "It is being deleted.",
    );
  });

  it("is on from the instant of its date on, and with a text that is no instant", () => {
    const of = (after: string) => restart(kind, { spec: { rollout: { after } } }).state;

    expect(of(at(NOW))).toBe("offered");
    expect(of("soon")).toBe("offered");
  });

  it("is off with 0 replicas, also with the Machines not read, or with none but those that are deleting", () => {
    const none = "There is no Machine to replace.";

    expect(whyOf(restart(kind, { spec: { replicas: 0 }, machines: "not-read" }))).toBe(none);
    expect(whyOf(restart(kind, { spec: { replicas: 0 } }))).toBe(none);
    expect(whyOf(restart(kind, { machines: [machine({ deleting: true })] }))).toBe(none);
    for (const machines of ["pending", "not-read"] as const) expect(restart(kind, { machines }).state).toBe("offered");
  });

  it("writes one field, now, with a proof of the value shown (P3)", () => {
    const { writes, confirm, problem } = planOf(kind, { spec: { rollout: { after: DATE } } });

    expect(problem).toBeUndefined();
    expect(confirm).toBe("Restart rollout");
    expect(writes).toEqual([
      {
        verb: "patch",
        target: offered(restart(kind)).target,
        guards: [],
        path: "/spec/rollout/after",
        label: "spec.rollout.after",
        from: DATE,
        to: SERVER_NOW,
      },
    ]);
  });

  it("says first that the date is by the clock of the computer, while the cluster gave no time", () => {
    const { then } = planOf(kind, {}, "computer");

    expect(then[0]).toBe(
      "The date is written by the clock of this computer, since the cluster gave no time: if that clock is wrong, the restart can start minutes late, or spare the newest Machines.",
    );
    expect(then.slice(1)).toEqual(planOf(kind).then);
  });

  it("says why it is not offered any more, with nothing to write (P4)", () => {
    const nothing = { writes: [], then: [], others: [], notUndone: [], confirm: "Restart rollout" };
    const paused = restart(kind, { row: { status: statusOf(["Paused"]) } });

    expect(restartPlanOf(paused, "server")).toMatchObject({ ...nothing, problem: whyOf(paused) });
    expect(restartPlanOf(paused, "server").gone).toBeUndefined();

    const gone = restartPlanOf(goneRestart(restart(kind)), "server");

    expect(gone).toMatchObject({ ...nothing, gone: `The ${kind} is not there any more.` });
    expect(gone.problem).toBeUndefined();
  });

  it("says for how long each Node is drained, from the template of its Machines", () => {
    const deletion = { nodeDrainTimeoutSeconds: 600 };
    const template = { spec: { deletion } };

    expect(planOf(kind).then).toContain("The Node of each is drained first, with no limit of time.");
    expect(planOf(kind, { spec: kind === MD ? { template } : { machineTemplate: template } }).then).toContain(
      "The Node of each is drained first, for 10 minutes at most.",
    );
  });

  it("says what becomes of the rollout that is on", () => {
    const status = statusOf(["Rolling out"]);
    const said = (machines: RestartedMachines) =>
      planOf(kind, { row: { status }, machines }).then.filter((line) => line.startsWith("A rollout is on"));
    const made = machine({ isNew: true });

    expect(said([...three, made])).toEqual(["A rollout is on, and has made 1 new Machine: it is replaced again."]);
    expect(said([...three, made, made])).toEqual([
      "A rollout is on, and has made 2 new Machines: they are replaced again.",
    ]);
    expect(said([...three, { ...made, deleting: true }])).toEqual([
      "A rollout is on, and this restart takes its place.",
    ]);
    expect(said("not-read")).toEqual(["A rollout is on: the Machines that it has made are replaced again."]);
    expect(planOf(kind, { machines: [made] }).then.join()).not.toContain("A rollout is on");
  });

  it("says that a restart may be on, while the model says none, when the date has passed with Machines from before it (F12)", () => {
    const passed = { rollout: { after: DATE } };
    const said = (given: Case) =>
      planOf(kind, { spec: passed, ...given }).then.filter((line) => /^(This date|A rollout)/.test(line));
    const since = machine({ created: Date.parse(DATE), isNew: true });

    expect(said({})).toEqual([
      "This date has passed, and 3 Machines were created before it: a restart may be on already.",
    ]);
    expect(said({ machines: [machine(), since, machine({ deleting: true })] })).toEqual([
      "This date has passed, and 1 Machine was created before it: a restart may be on already.",
    ]);
    // At its end, with no date, with one that is no instant, and with nothing read to tell it by.
    expect(said({ machines: [since] })).toEqual([]);
    expect(said({ spec: {} })).toEqual([]);
    expect(said({ spec: { rollout: { after: "soon" } } })).toEqual([]);
    expect(said({ machines: "not-read" })).toEqual([]);
    // Those from before the date are not new, though the cluster still says so.
    expect(said({ row: { status: statusOf(["Rolling out"]) }, machines: [machine({ isNew: true }), since] })).toEqual([
      "A rollout is on, and has made 1 new Machine: it is replaced again.",
    ]);
  });

  it("goes on from the date that an answer gave as it does once the view has it, and no other (SPEC-0018, G2)", () => {
    const machines = [machine({ created: NOW - 40 * SECOND, isNew: true }), machine()];
    const row = { status: statusOf(["Rolling out"]) };
    const from = (after?: string) => restart(kind, { machines, row, spec: after === undefined ? {} : dated(after) });

    expect(offered(from(DATE)).facts).toMatchObject({ made: 1, older: 1 });
    expect(offered(from(at(NOW - 30 * SECOND))).facts).toMatchObject({ made: 0, older: 2 });
    for (const given of [at(NOW - 30 * SECOND), at(NOW + MINUTE)]) {
      expect(restartFrom(from(DATE), given, NOW)).toEqual(from(given));
    }
    expect(restartFrom(from(DATE), null, NOW)).toEqual(from());
    expect(restartFrom(from(DATE), undefined, NOW)).toEqual(from(DATE));

    const gone = goneRestart(from(DATE));

    expect(restartFrom(gone, at(NOW), NOW)).toBe(gone);
  });

  it("says that the upgrade of the Cluster replaces them again, while its turn has not come and the topology sets no date", () => {
    const words = `The Cluster is upgrading: at the turn of this ${kind} its Machines are replaced again.`;
    const before: Case = {
      row: { setBy: { by: "unset-topology" }, clusterStatus: statusOf(["Upgrading"]) },
      cluster: clusterOf({ version: "v1.37.0" }),
    };

    expect(planOf(kind, before).then).toContain(words);
    for (const other of [
      { ...before, cluster: clusterOf({ version: "v1.36.0" }) },
      { ...before, row: { ...before.row, clusterStatus: statusOf() } },
      { ...before, row: { ...before.row, clusterStatus: undefined } },
      { ...before, row: { ...before.row, setBy: { by: "nobody" } } },
    ] as const) {
      expect(planOf(kind, other).then).not.toContain(words);
    }
  });

  it("names who else writes the date, the topology first (G3)", () => {
    const managedFields = [
      { manager: "clusterctl", time: DATE, fieldsV1: { "f:spec": { "f:rollout": { "f:after": {} } } } },
    ];

    const unset = "The topology of the Cluster does not set this date, and does not put it back.";
    const opened = restart(kind, {
      spec: dated(DATE),
      metadata: { managedFields },
      row: { setBy: { by: "unset-topology" } },
    });
    const othersFrom = (given?: string | null) => restartPlanOf(restartFrom(opened, given, NOW), "server").others;

    expect(planOf(kind).others).toEqual([]);
    expect(othersFrom()).toEqual([unset, "clusterctl wrote this date last, and can write it again."]);
    // Who wrote the date that an answer gave is not known: it is not the one of the date that the view has.
    for (const given of [at(NOW - 30 * SECOND), null]) expect(othersFrom(given)).toEqual([unset]);
  });

  it("says what is not undone, and what was asked, with the Machines that are not deleting", () => {
    const name = kind === MD ? "some-md" : "some-cp";
    const accepted = (machines: RestartedMachines) => planOf(kind, { machines }).accepted;

    expect(planOf(kind).notUndone).toEqual([
      "Once begun it cannot be taken back, and what is only on the disks of the old Machines is lost.",
    ]);
    expect(accepted([...three, machine({ deleting: true })])).toBe(
      `Asked to replace the 3 Machines of ${kind} ${name}. Its details show how far it is.`,
    );
    expect(accepted([machine()])).toContain("Asked to replace the 1 Machine of");
    expect(accepted("not-read")).toContain("Asked to replace the Machines of");
    expect(planOf(kind).acceptedLate).toBe(`The cluster has the date: the rollout of ${kind} ${name} starts again.`);
  });
});

describe.each(KINDS)("the restart of a %s whose date the topology sets (P2, G2)", (kind) => {
  const LIST = "/spec/topology/workers/machineDeployments";
  const placeAt = (index: number) =>
    kind === MD
      ? {
          guards: [{ path: `${LIST}/${index}/name`, value: "md-0" }],
          path: `${LIST}/${index}/rollout/after`,
          label: "spec.topology.workers.machineDeployments[md-0].rollout.after",
        }
      : {
          guards: [],
          path: "/spec/topology/controlPlane/rollout/after",
          label: "spec.topology.controlPlane.rollout.after",
        };
  const target = {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "clusters",
    kind: "Cluster",
    namespace: "some-namespace",
    name: "some-cluster",
    uid: "of-cluster",
  };
  const name = kind === MD ? "some-md" : "some-cp";
  const inTopology = (after: string, given: Case = {}) =>
    owned(kind, { ...given, cluster: topologyOf(kind, dated(after)) });

  it("is offered on the Cluster, with the date of the topology as written, whatever date the object has", () => {
    // Never parsed and written again.
    const after = "2025-12-31T23:09:00.5+01:00";

    for (const spec of [{}, dated(DATE), dated(after)]) {
      const value = offered(restart(kind, inTopology(after, { spec })));

      expect(value).toMatchObject({ object: { kind, name, cluster: "some-cluster" }, target, from: after });
      expect(value.place).toEqual(placeAt(1));
    }
  });

  it("writes the date of the topology alone, after the tests of the uid, of the name of an entry and of the date", () => {
    const { writes, problem } = planOf(kind, owned(kind));
    const { guards, path } = placeAt(1);

    expect(problem).toBeUndefined();
    expect(writes).toEqual([{ verb: "patch", target, ...placeAt(1), from: DATE, to: SERVER_NOW }]);
    expect(writes.flatMap((write) => jsonPatchOf({ ...write, to: "2026-12-28T15:20:31Z" }))).toEqual([
      { op: "test", path: "/metadata/uid", value: "of-cluster" },
      ...guards.map((guard) => ({ op: "test", ...guard })),
      { op: "test", path, value: DATE },
      { op: "replace", path, value: "2026-12-28T15:20:31Z" },
    ]);
  });

  it("has the name of the object to type, and in what was asked, never that of the Cluster (P6)", () => {
    const spec =
      kind === MD ? { rollout: { strategy: { rollingUpdate: { maxUnavailable: "100%" } } } } : { replicas: 1 };
    const plan = planOf(kind, owned(kind, { spec }));

    expect(plan.typedName).toBe(name);
    expect(plan.accepted).toBe(`Asked to replace the 3 Machines of ${kind} ${name}. Its details show how far it is.`);
    expect(plan.acceptedLate).toBe(`The cluster has the date: the rollout of ${kind} ${name} starts again.`);
  });

  it("is off while the object or the Cluster is deleted, and once the object is gone", () => {
    const deletionTimestamp = DATE;
    const cluster = topologyOf(kind, dated(DATE), { deletionTimestamp });

    expect(whyOf(restart(kind, owned(kind, { metadata: { deletionTimestamp } })))).toBe("It is being deleted.");
    expect(whyOf(restart(kind, owned(kind, { cluster })))).toBe("It is being deleted.");
    expect(goneRestart(restart(kind, owned(kind)))).toMatchObject({
      state: "off",
      why: `The ${kind} is not there any more.`,
      gone: true,
    });
  });

  it("is off with a Cluster of another read, which was not found or has no entry for it", () => {
    const row = { setBy: { by: "topology", after: DATE } } as const;
    const metadata = { labels: labelsOf(kind, "another") };
    const NO_ENTRY = "The topology of its Cluster has no entry for it.";

    expect(whyOf(restart(kind, { row, metadata, cluster: "not-found" }))).toBe(NO_ENTRY);
    // A control plane is no item of a list, so a topology always has its place.
    if (kind === MD) {
      expect(whyOf(restart(kind, { row, metadata, cluster: topologyOf(kind, dated(DATE)) }))).toBe(NO_ENTRY);
    }
  });

  it("is not held by the pause of a Cluster whose topology sets no date", () => {
    const given = owned(kind, {
      cluster: topologyOf(kind, {}),
      row: { clusterStatus: statusOf(["Paused"]) },
    });

    expect(restart(kind, given).state).toBe("offered");
  });

  it("is off while one of the two dates is ahead, that of the topology said first", () => {
    const [soon, later] = [at(NOW + SECOND), at(NOW + MINUTE)];
    const why = (inIt: string, own?: string) =>
      whyOf(restart(kind, inTopology(inIt, { spec: own === undefined ? {} : dated(own) })));

    expect(why(soon)).toBe(`A rollout is already set to start at ${soon}.`);
    expect(why(soon, DATE)).toBe(`A rollout is already set to start at ${soon}.`);
    expect(why(DATE, soon)).toBe(`A rollout is already set to start at ${soon}.`);
    expect(why(later, soon)).toBe(`A rollout is already set to start at ${later}.`);
    expect(why(at(NOW), at(NOW))).toBe("offered");
  });

  const held = (activity: object, conditions: object[] = [], given: Case = {}) =>
    planOf(
      kind,
      owned(kind, {
        ...given,
        cluster: topologyOf(kind, dated(DATE), {}, { conditions }),
        row: {
          clusterStatus: { activities: { state: "read", activities: [activity] } } as unknown as ObjectStatus,
          ...given.row,
        },
      }),
    ).then.filter((line) => /^(The Cluster|An upgrade|The topology)/.test(line));
  const UPGRADING = { name: "Upgrading", state: "Progressing" };
  const DEFERRED = {
    name: "Upgrading",
    state: "Blocked",
    condition: { type: "TopologyReconciled", reason: "MachineDeploymentsUpgradeDeferred" },
  };
  const FAILED = [{ type: "TopologyReconciled", status: "False", reason: "ReconcileFailed" }];

  it("says what can hold the date in the topology, in the order of the table", () => {
    const upgrading = `The Cluster is upgrading: the topology can hold the date until the turn of this ${kind}, and the restart starts by itself then.`;
    const failing =
      "The topology of the Cluster is failing, so the date may wait until that is repaired, and the restart starts by itself then: see its condition TopologyReconciled.";

    expect(held({ name: "Provisioning" })).toEqual([]);
    expect(held(UPGRADING)).toEqual([upgrading]);
    expect(held(DEFERRED)).toEqual([
      `An upgrade of the Cluster is deferred: a ${kind} that waits for it gets the date only when somebody lets it go on, and the restart starts by itself then.`,
    ]);
    expect(held({ name: "Provisioning" }, FAILED)).toEqual([failing]);
    expect(held(UPGRADING, FAILED)).toEqual([upgrading, failing]);
  });

  it("says it after what becomes of the rollout that is on, and before the control plane", () => {
    const row: Partial<RestartRow> = {
      status: statusOf(["Rolling out"], "Degraded"),
      clusterStatus: statusOf(["Upgrading"]),
      controlPlane: planeOf("v1.36.0", ["Upgrading"]),
    };

    expect(planOf(kind, owned(kind, { row })).then.map((line) => line.split(/[:,]/)[0])).toEqual([
      expect.any(String),
      "The Node of each is drained first",
      "A rollout is on",
      "The Cluster is upgrading",
      kind === MD ? "The control plane is upgrading" : "The control plane is degraded",
    ]);
  });

  it("says none of it of a topology that sets no date", () => {
    const { then } = planOf(
      kind,
      owned(kind, {
        cluster: topologyOf(kind, {}, {}, { conditions: FAILED }),
        row: { clusterStatus: statusOf(["Upgrading"]) },
      }),
    );

    expect(then.join()).not.toMatch(/can hold the date|is deferred|is failing/);
  });

  if (kind === MD) {
    it("says under OnDelete that its Machines count as out of date then, and never that it starts by itself", () => {
      const spec = { rollout: { strategy: { type: "OnDelete" } } };
      const failing =
        "The topology of the Cluster is failing, so the date may wait until that is repaired, and its Machines count as out of date then: see its condition TopologyReconciled.";

      expect(held(UPGRADING, FAILED, { spec })).toEqual([
        "The Cluster is upgrading: the topology can hold the date until the turn of this MachineDeployment, and its Machines count as out of date then.",
        failing,
      ]);
      expect(held(DEFERRED, [], { spec })).toEqual([
        "An upgrade of the Cluster is deferred: a MachineDeployment that waits for it gets the date only when somebody lets it go on, and its Machines count as out of date then.",
      ]);
    });

    it("follows the entry by its name when the indexes move, with the same label", () => {
      const moved = clusterOf({
        workers: {
          machineDeployments: [
            { name: "md-0", ...dated(DATE) },
            { name: "other", ...dated("soon") },
          ],
        },
      });
      const opened = restart(kind, owned(kind));
      const plan = restartPlanOf(restart(kind, owned(kind, { cluster: moved })), "server", opened);

      expect(plan.problem).toBeUndefined();
      expect(plan.writes).toEqual([{ verb: "patch", target, ...placeAt(0), from: DATE, to: SERVER_NOW }]);
    });
  } else {
    it("does not take for one of the class, in a confirmation, the date that the topology has not taken off yet", () => {
      const BY_CLASS = /^The class of its Cluster sets this date, and would put it back\./;
      const managedFields = [
        { manager: "capi-topology", time: DATE, fieldsV1: { "f:spec": { "f:rollout": { "f:after": {} } } } },
      ];
      const given: Case = { spec: dated(DATE), metadata: { managedFields } };
      const inIt = restart(kind, owned(kind, given));
      const takenOut = restart(kind, owned(kind, { ...given, cluster: topologyOf(kind, {}) }));
      const onObject = restart(kind, owned(kind, { cluster: topologyOf(kind, {}) }));

      expect(restartPlanOf(takenOut, "server", inIt)).toMatchObject({
        problem: "The topology of its Cluster does not set this date any more.",
        writes: [],
      });
      // The object alone does not say whose the date is: so its button, and a confirmation that never saw it there.
      expect(whyOf(takenOut)).toMatch(BY_CLASS);
      expect(restartPlanOf(takenOut, "server").problem).toMatch(BY_CLASS);
      expect(restartPlanOf(takenOut, "server", onObject).problem).toMatch(BY_CLASS);
      // Any other reason stays as it is.
      expect(restartPlanOf(restart(kind, owned(kind, { cluster: "pending" })), "server", inIt).problem).toMatch(
        /^Its Cluster is still loading/,
      );
    });
  }

  it("names the topology first, then the last manager of the date in it, and not that of the object (G3)", () => {
    const fields = { "f:rollout": { "f:after": {} } };
    const inIt =
      kind === MD
        ? { "f:workers": { "f:machineDeployments": { 'k:{"name":"md-0"}': fields } } }
        : { "f:controlPlane": fields };
    const managedFields = [{ manager: "a-pipeline", time: DATE, fieldsV1: { "f:spec": { "f:topology": inIt } } }];
    const ofObject = [{ manager: "clusterctl", time: DATE, fieldsV1: { "f:spec": fields } }];
    const topology = `The topology of the Cluster sets this date, so it is written there, and the topology gives it to the ${kind}.`;

    const opened = restart(
      kind,
      owned(kind, {
        cluster: topologyOf(kind, dated(DATE), { managedFields }),
        metadata: { managedFields: ofObject },
      }),
    );

    expect(restartPlanOf(opened, "server").others).toEqual([
      topology,
      "a-pipeline wrote this date last, and can write it again.",
    ]);
    expect(restartPlanOf(restartFrom(opened, at(NOW - 30 * SECOND), NOW), "server").others).toEqual([topology]);
    expect(planOf(kind, owned(kind, { metadata: { managedFields: ofObject } })).others).toEqual([topology]);
  });

  it("counts who is from before the date that is written over, and what is new by the date of the object", () => {
    const machines = [
      machine({ created: Date.parse(DATE) - 5 * MINUTE }),
      machine({ created: Date.parse(DATE) - 3 * MINUTE, isNew: true }),
    ];
    const factsOf = (own: string | undefined) =>
      offered(restart(kind, owned(kind, { machines, spec: own === undefined ? {} : dated(own) }))).facts;

    expect(factsOf(at(Date.parse(DATE) - 4 * MINUTE))).toMatchObject({ made: 1, older: 2 });
    expect(factsOf(undefined)).toMatchObject({ made: 1, older: 2 });
    expect(factsOf(DATE)).toMatchObject({ made: 0, older: 2 });
  });

  it("goes on from the date that an answer gave as it does once the view has it, while the object has its own", () => {
    const machines = [
      machine({ created: Date.parse(DATE) - 5 * MINUTE }),
      machine({ created: Date.parse(DATE) + 5 * SECOND, isNew: true }),
      machine({ created: Date.parse(DATE) + 15 * SECOND, isNew: true }),
    ];
    const having = (after?: string) =>
      restart(
        kind,
        owned(kind, {
          machines,
          cluster: topologyOf(kind, after === undefined ? {} : dated(after)),
          spec: dated(DATE),
          row: { status: statusOf(["Rolling out"]) },
        }),
      );
    const opened = having(DATE);
    const since = at(Date.parse(DATE) + 10 * SECOND);

    expect(offered(having(since)).facts).toMatchObject({ made: 2, older: 2 });
    for (const given of [since, at(NOW + MINUTE)]) expect(restartFrom(opened, given, NOW)).toEqual(having(given));
    // The topology sets none any more: the date is that of the object, which is another write.
    expect(restartPlanOf(restartFrom(opened, null, NOW), "server", opened)).toEqual(
      restartPlanOf(having(), "server", opened),
    );
  });

  it("stops a confirmation whose date is in another place by now, both ways, and follows one that changes there", () => {
    const onObject = restart(kind, owned(kind, { cluster: topologyOf(kind, {}) }));
    const inIt = restart(kind, owned(kind));
    const another = restart(kind, inTopology("2026-01-01T00:09:30Z"));

    expect(restartPlanOf(inIt, "server", onObject)).toMatchObject({
      problem: "The topology of its Cluster sets this date now, and would put it back.",
      writes: [],
    });
    expect(restartPlanOf(onObject, "server", inIt)).toMatchObject({
      problem: "The topology of its Cluster does not set this date any more.",
      writes: [],
    });
    expect(restartPlanOf(another, "server", inIt)).toMatchObject({
      writes: [{ path: placeAt(1).path, from: "2026-01-01T00:09:30Z" }],
    });
    expect(restartPlanOf(another, "server", inIt).problem).toBeUndefined();
  });

  it("tells a Cluster that went while the confirmation was open from one that was not read", () => {
    const NOT_READ = "Its Cluster was not read, so who sets this date is not known.";
    const went = restart(kind, owned(kind, { cluster: "not-found" }));

    for (const opened of [restart(kind, owned(kind)), restart(kind, owned(kind, { cluster: topologyOf(kind, {}) }))]) {
      const plan = restartPlanOf(went, "server", opened);

      expect(plan).toMatchObject({ gone: "The Cluster is not there any more.", writes: [] });
      expect(plan.problem).toBeUndefined();
    }
    // A button that is off from the start has no Cluster that it knew.
    expect(whyOf(went)).toBe(NOT_READ);
    for (const plan of [restartPlanOf(went, "server"), restartPlanOf(went, "server", goneRestart(went))]) {
      expect(plan).toMatchObject({ problem: NOT_READ });
      expect(plan.gone).toBeUndefined();
    }
    for (const cluster of ["pending", "not-served", "held"] as const) {
      const plan = restartPlanOf(restart(kind, owned(kind, { cluster })), "server", restart(kind, owned(kind)));

      expect(plan.problem, cluster).toMatch(/^Its Cluster (is still loading|was not read)/);
      expect(plan.gone).toBeUndefined();
    }
    // The object that left takes its own words, also with its Cluster.
    expect(restartPlanOf(goneRestart(went), "server", restart(kind, owned(kind))).gone).toBe(
      `The ${kind} is not there any more.`,
    );
  });

  it("goes on being offered for an object of no topology whose Cluster went", () => {
    const plan = restartPlanOf(restart(kind, { cluster: "not-found" }), "server", restart(kind));

    expect([plan.writes.length, plan.gone, plan.problem]).toEqual([1, undefined, undefined]);
  });
});

describe("how the Machines go (P5, P6)", () => {
  const rolling = (rollingUpdate: object, replicas = 3): Case => ({
    spec: { replicas, rollout: { strategy: { type: "RollingUpdate", rollingUpdate } } },
  });

  it("of a MachineDeployment that allows none unavailable: an old one goes only when a new one is available", () => {
    const words = (given: Case) => planOf(MD, given).then[0];
    const end = (more: string) =>
      `made from its spec of now. An old one goes only when a new one is available, with ${more} at most meanwhile.`;

    expect(words({})).toBe(`All 3 Machines are replaced by new ones ${end("1 more Machine")}`);
    expect(words({ machines: [machine()] })).toBe(`Its 1 Machine is replaced by a new one ${end("1 more Machine")}`);
    expect(words({ ...rolling({ maxSurge: 2 }), machines: "not-read" })).toBe(
      `All its Machines are replaced by new ones ${end("2 more Machines")}`,
    );
    expect(planOf(MD).typedName).toBeUndefined();
  });

  it("of one that allows some: how many can be missing, and how many more there can be, only with a surge", () => {
    const words = (given: Case) => planOf(MD, given).then[0];
    const start = "All 3 Machines are replaced by new ones made from its spec of now. Meanwhile up to";

    expect(words(rolling({ maxSurge: 1, maxUnavailable: 2 }))).toBe(
      `${start} 2 of them can be missing, and there can be up to 1 more.`,
    );
    expect(words(rolling({ maxSurge: 0, maxUnavailable: 0 }))).toBe(`${start} 1 of them can be missing.`);
    expect(planOf(MD, rolling({ maxSurge: 0, maxUnavailable: 2 })).typedName).toBeUndefined();
  });

  it("of one that allows as many as its replicas: all can go first, and the name is typed", () => {
    const end =
      "can go before a new one is available: for a while there may be no Node of this MachineDeployment, and its workloads have nowhere to run.";
    const all = planOf(MD, rolling({ maxSurge: 1, maxUnavailable: "100%" }));

    expect(all.then[0]).toBe(`All 3 Machines ${end}`);
    expect(all.typedName).toBe("some-md");

    // The only Machine goes first where the surge is 0 (F10).
    const one = planOf(MD, { ...rolling({ maxSurge: 0 }, 1), machines: [machine()] });

    expect(one.then[0]).toBe(`Its 1 Machine ${end}`);
    expect(one.typedName).toBe("some-md");
    expect(planOf(MD, { ...rolling({ maxSurge: 0 }, 1), machines: "not-read" }).then[0]).toBe(
      `All its Machines ${end}`,
    );
  });

  it("of one under OnDelete: nothing by itself, no drain, and other words for what was asked and is not undone", () => {
    const spec = { rollout: { strategy: { type: "OnDelete" } } };
    const start = "Nothing is replaced by itself: its strategy is OnDelete, so";
    const plan = planOf(MD, { spec });

    expect(plan.then).toEqual([`${start} each of the 3 Machines is replaced when somebody deletes it.`]);
    expect(planOf(MD, { spec, machines: [machine()] }).then).toEqual([
      `${start} its 1 Machine is replaced when somebody deletes it.`,
    ]);
    expect(planOf(MD, { spec, machines: "pending" }).then).toEqual([
      `${start} each of its Machines is replaced when somebody deletes it.`,
    ]);
    expect(plan.typedName).toBeUndefined();
    expect(plan.notUndone).toEqual([
      "The old Machines count as out of date from now on, and there is no way back from here.",
    ]);
    expect(plan.accepted).toBe(
      "Asked for a new rollout of MachineDeployment some-md: each Machine is replaced when it is deleted.",
    );
  });

  it("of one under OnDelete with a rollout on, or an upgrade: they count as out of date, and none is replaced again", () => {
    const spec = { rollout: { strategy: { type: "OnDelete" } } };
    const made = machine({ isNew: true });
    const said = (machines: RestartedMachines) =>
      planOf(MD, { spec, machines, row: { status: statusOf(["Rolling out"]) } }).then.slice(1);

    expect(said([machine(), made])).toEqual([
      "A rollout is on, and has made 1 new Machine: it counts as out of date too.",
    ]);
    expect(said([machine(), made, made])).toEqual([
      "A rollout is on, and has made 2 new Machines: they count as out of date too.",
    ]);
    expect(said([machine()])).toEqual(["A rollout is on, and this restart takes its place."]);
    expect(said("not-read")).toEqual(["A rollout is on: the Machines that it has made count as out of date too."]);
    expect(
      planOf(MD, {
        spec,
        row: { setBy: { by: "unset-topology" }, clusterStatus: statusOf(["Upgrading"]) },
        cluster: clusterOf({ version: "v1.37.0" }),
      }).then.slice(1),
    ).toEqual([
      "The Cluster is upgrading: at the turn of this MachineDeployment its Machines count as out of date again.",
    ]);
  });

  it("of a control plane: one at a time, a new one first with a surge, an old one first with none", () => {
    const start = "Machines of the control plane are replaced one at a time, while the others are healthy:";

    expect(planOf(KCP).then[0]).toBe(`The 3 ${start} a new one is added, then an old one is deleted.`);
    expect(planOf(KCP, { machines: "not-read" }).then[0]).toBe(
      `The ${start} a new one is added, then an old one is deleted.`,
    );
    expect(planOf(KCP, rolling({ maxSurge: 0 })).then[0]).toBe(
      `The 3 ${start} an old one is deleted, then a new one is added. Meanwhile there is one fewer.`,
    );
    expect(planOf(KCP).typedName).toBeUndefined();
  });

  it("of a control plane with one Machine of the replicas that it asks: in the singular", () => {
    const one = [machine()];
    const start = "The 1 Machine of the control plane is replaced:";

    expect(planOf(KCP, { machines: one }).then[0]).toBe(`${start} a new one is added, then the old one is deleted.`);
    expect(planOf(KCP, { ...rolling({ maxSurge: 0 }), machines: one }).then[0]).toBe(
      `${start} the old one is deleted, then a new one is added. Meanwhile there is one fewer.`,
    );
  });

  it("of a control plane of one, also while a rollout gives it 2 Machines: the name is typed", () => {
    for (const machines of [[machine()], [machine(), machine({ isNew: true })]]) {
      const plan = planOf(KCP, { spec: { replicas: 1 }, machines });

      expect(plan.then[0]).toBe(
        "The control plane has one member, and it is replaced: a second Machine is added, then the first is deleted. While there are 2, and with an etcd of its own, the loss of either stops the control plane. Meanwhile the Cluster can show as not available, though its API server should go on answering.",
      );
      expect(plan.typedName).toBe("some-cp");
    }
    // A MachineDeployment of one that surges loses none.
    expect(planOf(MD, { spec: { replicas: 1 }, machines: [machine()] }).typedName).toBeUndefined();
  });

  it("of a control plane that is not Healthy: a step waits for it", () => {
    const last = (health: string) => planOf(KCP, { row: { status: statusOf([], health) } }).then.at(-1);

    for (const health of ["Degraded", "Unhealthy", "Unknown"]) {
      expect(last(health)).toBe(
        `The control plane is ${health.toLowerCase()}: a step starts only when its Machines are healthy.`,
      );
    }
    for (const health of ["Healthy", "none"]) expect(last(health)).toContain("is drained first");
  });

  it("of a MachineDeployment whose control plane holds new Machines back: they can wait", () => {
    const asks = clusterOf({ version: "v1.37.0" });
    const last = (controlPlane?: ReturnType<typeof planeOf>, cluster = CLUSTER) =>
      planOf(MD, { row: { controlPlane }, cluster }).then.at(-1);

    expect(last(planeOf("v1.36.0", [], {}))).toBe(
      "The control plane is provisioning: new Machines can wait until it is done.",
    );
    expect(last(planeOf("v1.36.0", ["Upgrading"]))).toBe(
      "The control plane is upgrading: new Machines can wait until it is done.",
    );
    expect(last(planeOf("v1.36.0"), asks)).toBe(
      "The control plane waits for its upgrade to v1.37.0: new Machines can wait until it is done.",
    );
    expect(last(planeOf("v1.37.0"), asks)).toBe(
      "It is at v1.36.0 and the control plane at v1.37.0: new Machines can wait until they are the same.",
    );
    // The health of a MachineDeployment itself holds nothing, nor does that of its control plane.
    expect(planOf(MD, { row: { status: statusOf([], "Degraded") } }).then.at(-1)).toContain("is drained first");
    for (const none of [undefined, planeOf("v1.36.0")]) expect(last(none)).toContain("is drained first");
  });

  it("of a control plane that waits for its upgrade: no new Machine until that begins, and before its health", () => {
    const WAITS = "It waits for its upgrade to v1.37.0: no new Machine is made until that begins.";
    const cluster = clusterOf({ version: "v1.37.0" });
    const row = { status: statusOf(["Provisioning"], "Degraded") };
    const thenOf = (version: string) =>
      planOf(KCP, { spec: { version }, status: { version }, cluster, row }).then.slice(-2);

    expect(thenOf("v1.36.0")).toEqual([
      WAITS,
      "The control plane is degraded: a step starts only when its Machines are healthy.",
    ]);
    expect(thenOf("v1.37.0")).not.toContain(WAITS);
  });
});

describe.each(KINDS)("the row Rollout after of a %s (P7, The row)", (kind) => {
  const row = (
    after: string | undefined,
    {
      setBy = { by: "nobody" },
      machines = three,
      now = NOW,
      ahead = 0,
      ...spec
    }: { setBy?: DateSetBy; machines?: RestartedMachines; now?: number; ahead?: number; replicas?: number } = {},
  ) => rolloutAfterRowOf(objectOf(kind, { spec: { ...spec, rollout: { after } } }), kind, setBy, machines, now, ahead);
  const written = (text: string) => ({ state: "written", text });

  it("has no date, no count and no instant while the date is not set", () => {
    expect(row(undefined)).toEqual({
      date: undefined,
      count: undefined,
      asked: undefined,
      tooltip: ["The Machines created before this instant are replaced once it has passed."],
      at: undefined,
    });
  });

  it("has the instant ahead, at which it says something else, with no count", () => {
    const after = at(NOW + SECOND);

    expect(row(after)).toMatchObject({
      date: { time: written(after), passed: false },
      count: undefined,
      at: NOW + SECOND,
    });
  });

  it("counts the Machines created since, once the date has passed and they were read", () => {
    const made = machine({ created: NOW });

    expect(row(at(NOW))).toMatchObject({
      date: { time: written(at(NOW)), passed: true },
      count: "0 of 3 Machines created since",
      at: undefined,
    });
    expect(row(at(NOW), { machines: [...three, made, made] }).count).toBe("2 of 3 Machines created since");
    expect(row(at(NOW), { machines: [made], replicas: 1 }).count).toBe("1 of 1 Machine created since");
    // "of 3" is left out when the replicas are not set.
    expect(row(at(NOW), { machines: [made], replicas: undefined }).count).toBe("1 Machine created since");
    expect(row(at(NOW), { replicas: undefined }).count).toBe("0 Machines created since");
    for (const machines of ["pending", "not-read"] as const) {
      expect(row(at(NOW), { machines })).toMatchObject({ date: { passed: true }, count: undefined });
    }
  });

  it("is by the clock of the API server, 10 minutes ahead of the computer and 10 behind, and waits by that of the computer", () => {
    // Just written by a computer that is behind: it has passed, and the button is on.
    const behind = { now: NOW - 10 * MINUTE, ahead: 10 * MINUTE };

    expect(row(at(NOW), behind)).toMatchObject({ date: { passed: true }, count: "0 of 3 Machines created since" });
    expect(restart(kind, { spec: { rollout: { after: at(NOW) } }, now: behind.now + behind.ahead }).state).toBe(
      "offered",
    );
    expect(row(at(NOW + SECOND), behind)).toMatchObject({ date: { passed: false }, at: behind.now + SECOND });
    expect(row(at(NOW + SECOND), { now: NOW + 10 * MINUTE, ahead: -10 * MINUTE })).toMatchObject({
      date: { passed: false },
      at: NOW + 10 * MINUTE + SECOND,
    });
  });

  it("waits for the first of the two dates that are ahead, that of the object and that of the topology", () => {
    const asks = (instant: number) => ({ setBy: { by: "topology", after: at(instant) } as const });
    const [soon, later] = [NOW + SECOND, NOW + MINUTE];

    // The button goes on then, and the words of the row stay.
    expect(row(DATE, asks(soon))).toMatchObject({ date: { passed: true }, at: soon });
    expect(row(undefined, asks(soon))).toMatchObject({ date: undefined, at: soon });
    expect(row(at(soon), asks(later)).at).toBe(soon);
    expect(row(at(later), asks(soon)).at).toBe(soon);
    expect(row(at(soon), asks(NOW)).at).toBe(soon);
    expect(row(DATE, asks(NOW)).at).toBeUndefined();
    expect(row(DATE, { setBy: { by: "topology", after: "soon" } }).at).toBeUndefined();
    // By the clock of the computer, 10 minutes behind.
    expect(row(DATE, { ...asks(soon), now: NOW - 10 * MINUTE, ahead: 10 * MINUTE }).at).toBe(
      NOW - 10 * MINUTE + SECOND,
    );
  });

  it("is neither passed nor ahead for a text that is no instant", () => {
    expect(row("soon")).toMatchObject({
      date: { time: { state: "unavailable" }, passed: false },
      count: undefined,
      at: undefined,
    });
  });

  it("has the date that the topology asks while the object has another, or none", () => {
    const setBy = { by: "topology", after: DATE } as const;
    const asked = {
      before: "The topology of its Cluster asks for ",
      time: written(DATE),
      after: `, which this ${kind} does not have yet.`,
    };

    expect(row(undefined, { setBy }).asked).toEqual(asked);
    expect(row(at(NOW), { setBy }).asked).toEqual(asked);
    for (const same of [DATE, "2026-01-01T01:09:00+01:00"]) expect(row(same, { setBy }).asked).toBeUndefined();
    for (const by of ["nobody", "unset-topology", "class"] as const) {
      expect(row(at(NOW), { setBy: { by } }).asked).toBeUndefined();
    }
  });
});

it("says in the tooltip of the row that under OnDelete each Machine waits to be deleted", () => {
  const spec = { rollout: { strategy: { type: "OnDelete" } } };

  expect(rolloutAfterRowOf(deployment({ spec }), MD, { by: "nobody" }, three, NOW, 0).tooltip).toEqual([
    "The Machines created before this instant are replaced once it has passed.",
    "Each is replaced only once it is deleted.",
  ]);
});

describe("the restart on every set of the fixtures", () => {
  interface Found {
    readonly state: string;
    readonly name: string;
    readonly restart: Restart;
  }

  // The restart as the details of each object give it, from the reads of its set.
  const found = STATES.flatMap((state): Found[] => {
    const objects = fixtureSet(state) as unknown as KubeObjectData[];
    const source = treeSourceOf(objects, { providers: READ_NO_DEPLOYMENT });
    const index = indexContext({ ...source.objects, clusters: source.clusters });
    const read = { index, now: CAPTURE, memo: new StatusMemo(), kinds: source.objects.tree?.providers };
    const { memo } = read;

    return [
      ...ofKind<MachineDeploymentObject>(objects as never, MD).map((object) => ({
        state,
        name: object.metadata.name ?? "",
        restart: machineDeploymentDetailsOf({ ...read, row: machineDeploymentRowOf(index, object, CAPTURE, memo) })
          .rollout.restarting,
      })),
      ...listedControlPlanesOf(index)
        .filter(({ kind }) => kind === KCP)
        .map((listed) => ({
          state,
          name: listed.object.metadata.name ?? "",
          restart: controlPlaneDetailsOf({ ...read, row: controlPlaneRowOf(index, listed, CAPTURE, memo) }).rollout
            .restarting,
        })),
    ];
  });
  const restartIn = (state: string, end: string) => {
    const [one, ...more] = found.filter((each) => each.state === state && each.name.endsWith(end));

    if (one === undefined || more.length > 0) throw new Error(`Not one of ${state} ends in ${end}`);
    return one.restart;
  };

  it("is offered for each but those of the states that turn it off", () => {
    const off = found.filter(({ restart: each }) => each.state !== "offered");

    // Counted in the files: no topology of a set sets a date.
    expect(found).toHaveLength(
      STATES.flatMap((state) => fixtureSet(state)).filter(({ kind }) => kind === MD || kind === KCP).length,
    );
    expect(off.map(({ state, name, restart: each }) => [state, name, whyOf(each).split(".")[0]])).toEqual([
      ["deleting", "freelens-capi-deleting-md-0-8dcql", "It is being deleted"],
      ["deleting", "freelens-capi-deleting-4kcdh", "It is being deleted"],
      ["kamaji-paused", "freelens-capi-kamaji-paused-md-0", "It is paused, by itself or with its Cluster"],
      ["no-status", "freelens-capi-no-status-md-0", "There is no Machine to replace"],
      ["no-status", "freelens-capi-no-status-control-plane", "There is no Machine to replace"],
      ["paused", "freelens-capi-paused-md-0-vzf8f", "It is paused, by itself or with its Cluster"],
      ["paused", "freelens-capi-paused-q6kg9", "It is paused, by itself or with its Cluster"],
      ["rollout-states", "freelens-capi-rollout-states-paused", "Its rollouts are paused"],
    ]);
  });

  it("knows the strategies and the pause of rollout-states", () => {
    expect(offered(restartIn("rollout-states", "-on-delete")).facts.strategy).toEqual({ type: "on-delete" });
    expect(whyOf(restartIn("rollout-states", "-paused"))).toMatch(/^Its rollouts are paused/);
    expect(offered(restartIn("rollout-states", "-percentages")).facts.strategy).toEqual({
      type: "rolling",
      surge: 1,
      unavailable: 0,
    });
  });

  it("knows what holds new Machines back, from the control plane and the Cluster of the details", () => {
    const holdIn = (state: string, end: string) => offered(restartIn(state, end)).facts.controlPlane;
    const waits = { state: "upgrade-waits", to: "v1.37.0" };

    expect(holdIn("healthy", "-md-0-m9x7h")).toBeUndefined();
    expect(holdIn("upgrading", "-md-0-82krw")).toBe("upgrading");
    expect(holdIn("topology-hook-blocked", "-md-0-5z68p")).toEqual(waits);
    expect(holdIn("topology-hook-blocked", "-tgp7l")).toEqual(waits);
    expect(holdIn("topology-deferred", "-md-1-h4dxw")).toEqual({
      state: "versions",
      own: "v1.36.4",
      plane: "v1.37.0",
    });
  });

  it("offers a second restart of what rolls out, with the topology that sets no date named", () => {
    const again = offered(restartIn("rolling-out", "-t96dp"));

    expect(again.from).toBe("2025-12-31T23:59:38Z");
    expect(again.facts).toMatchObject({ rollingOut: true, machines: 3, made: 1 });
    expect(again.facts.writers).toEqual([
      "The topology of the Cluster does not set this date, and does not put it back.",
    ]);
    expect(offered(restartIn("control-plane-remediating", "-r8m2q")).facts.strategy).toEqual({
      type: "rolling",
      surge: 0,
      unavailable: 1,
    });
  });
});

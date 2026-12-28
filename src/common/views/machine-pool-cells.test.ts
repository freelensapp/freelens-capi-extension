import { describe, expect, it } from "vitest";
import { MACHINE_POOL_STATES } from "../../../integration/__tests__/machine-pool-expectations";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { providerDeployment, providersOf, READ_NO_DEPLOYMENT, source } from "../../../test/provider-sources";
import { withMetadata, withSpec, withStatus } from "../../../test/status-objects";
import { resolved } from "../../../test/tree-sources";
import { versionRanks } from "./cluster-cells";
import { indexContext, machinePoolRowOf, StatusMemo } from "./context";
import {
  clusterCell,
  conditionCell,
  countersWordOf,
  infrastructurePoolReads,
  machineKindOf,
  nodesCell,
  noMachinesWords,
  PoolSearchLists,
  poolActivityCell,
  readyNodesRow,
  replicasCell,
  replicasSetBy,
  rowCells,
  statusCell,
  versionCell,
} from "./machine-pool-cells";
import { NO_READS, reduceReads } from "./read-state";
import { MACHINE_POOL_WORDS, REPLICA_WORDS } from "./words";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ClusterObject, KubeObjectData, MachinePoolObject } from "../status/index";
import type { ContextIndex, MachinePoolRow, ProviderKindObjects } from "./context";
import type { InfrastructurePoolRead, MachineKindAnswer } from "./machine-pool-cells";
import type { ProvidersObjects } from "./providers";
import type { ReadEvent, ReadFailure, ReadsState } from "./read-state";

// The cases of SPEC-0010, "Tests", "Unit", `machine-pool-cells.test.ts`: the cells of the list (P4, P5, P13, P16, P17,
// "The list") from the MachinePools of the fixtures of SPEC-0002, `machine-pools`, whose provider keeps Machines,
// `machine-pool-without-machines`, whose provider keeps none, `no-status`, `bootstrap-content`, whose pool has no
// Machine yet (SPEC-0014), and the eight of `machine-pool-states` (P12), with what the status model gives them, and
// from objects made here for the states that no fixture holds.

const KINDS = ["Cluster", "Machine", "MachinePool", "MachineHealthCheck"];

interface IndexOptions {
  // The kinds whose load has not ended.
  readonly pending?: readonly string[];
  // The kinds refused in every namespace of their load, held back (SPEC-0004, P25).
  readonly held?: readonly string[];
  readonly providers?: ProvidersObjects;
  readonly change?: (object: KubeObject) => KubeObject;
}

// The index of the context of the pools of fixture sets, as the page of the MachinePools gives it: the Clusters, the
// Machines, the pools and the health checks read in the namespaces of the objects, the other kinds not served.
function indexOf(states: readonly string[], options: IndexOptions = {}): ContextIndex {
  const objects = states.flatMap((state) => fixtureSet(state)).map(options.change ?? ((object) => object));
  const namespaces = [...new Set(objects.map((object) => object.metadata.namespace ?? ""))];
  const events: ReadEvent[] = [{ type: "filter-changed", namespaces, selectedAll: false }];

  KINDS.forEach((kind, id) => {
    events.push({ type: "load-started", kind, id, namespaces });
    if (options.pending?.includes(kind)) return;
    if (options.held?.includes(kind)) {
      for (const _ of namespaces) {
        events.push({ type: "load-failed", kind, id, failure: { refused: true, message: "forbidden" } });
      }
    }
    events.push({ type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: CAPTURE });
  });

  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];

  return indexContext({
    reads: events.reduce(reduceReads, NO_READS),
    clusters: { key: "Cluster", items: items("Cluster") },
    machines: { key: "Machine", items: items("Machine") },
    machineSets: { key: undefined, items: [] },
    machineDeployments: { key: undefined, items: [] },
    machinePools: { key: "MachinePool", items: items("MachinePool") },
    healthChecks: { key: "MachineHealthCheck", items: items("MachineHealthCheck") },
    clusterClasses: { key: undefined, items: [] },
    providers: options.providers ?? READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  });
}

function rowsOf(states: readonly string[], options: IndexOptions = {}, memo = new StatusMemo()): MachinePoolRow[] {
  const index = indexOf(states, options);

  return index.objects.machinePools.items.map((pool) => machinePoolRowOf(index, pool, CAPTURE, memo));
}

// The one pool of a set.
function rowOf(state: string, options: IndexOptions = {}): MachinePoolRow {
  const [row] = rowsOf([state], options);

  if (row === undefined) throw new Error(`no MachinePool in ${state}`);
  return row;
}

// The set whose provider keeps Machines for its pool, the one whose provider keeps none, the one with no status, and
// the one whose pool has no bootstrap data and so no Machine yet (SPEC-0014).
const WITH_MACHINES = "machine-pools";
const WITHOUT_MACHINES = "machine-pool-without-machines";
const NO_STATUS = "no-status";
const BOOTSTRAP_CONTENT = "bootstrap-content";
const ALL = [WITH_MACHINES, WITHOUT_MACHINES, NO_STATUS, BOOTSTRAP_CONTENT];

// The eight pools of the set of P12, by what each is: the row of one, and its infrastructure pool as the page read it.
const { state: POOL_STATES, pools: STATE_POOLS } = MACHINE_POOL_STATES;

type StatePool = keyof typeof STATE_POOLS;

function stateRow(pool: StatePool): MachinePoolRow {
  const row = rowsOf([POOL_STATES]).find(({ pool: { metadata } }) => metadata.name === STATE_POOLS[pool]);

  if (row === undefined) throw new Error(`no MachinePool ${STATE_POOLS[pool]} in ${POOL_STATES}`);
  return row;
}

function stateInfrastructure(pool: StatePool): InfrastructurePoolRead {
  const spec = stateRow(pool).pool.spec as unknown as { template: { spec: { infrastructureRef: { name: string } } } };
  const { name } = spec.template.spec.infrastructureRef;
  const object = ofKind<KubeObjectData>(fixtureSet(POOL_STATES), "DevMachinePool").find(
    ({ metadata }) => metadata.name === name,
  );

  if (object === undefined) throw new Error(`no DevMachinePool ${name} in ${POOL_STATES}`);
  return { state: "found", object };
}

// A change of the pool of a set.
function changing(change: (pool: MachinePoolObject) => KubeObjectData): (object: KubeObject) => KubeObject {
  return (object) =>
    object.kind === "MachinePool" ? (change(object as unknown as MachinePoolObject) as unknown as KubeObject) : object;
}

// A change of the Cluster of a set.
function changingCluster(change: (cluster: ClusterObject) => KubeObjectData): (object: KubeObject) => KubeObject {
  return (object) =>
    object.kind === "Cluster" ? (change(object as unknown as ClusterObject) as unknown as KubeObject) : object;
}

// The infrastructure pool of the pool of a set, as the page read it (P6).
function infrastructureOf(state: string): InfrastructurePoolRead {
  const [object] = ofKind<KubeObjectData>(fixtureSet(state), "DevMachinePool");

  if (object === undefined) throw new Error(`no DevMachinePool in ${state}`);
  return { state: "found", object };
}

function infrastructure(status: unknown): InfrastructurePoolRead {
  return {
    state: "found",
    object: {
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      kind: "DevMachinePool",
      metadata: { name: "pool", namespace: "default" },
      ...(status === undefined ? {} : { status }),
    } as KubeObjectData,
  };
}

// The four cases of P4, and the three ways in which the view does not read the object (P6).
const KIND: MachineKindAnswer = { answer: "kind", kind: "DevMachine" };
const NONE: MachineKindAnswer = { answer: "none" };
const PENDING: MachineKindAnswer = { answer: "pending" };
const WRONG_TYPE: MachineKindAnswer = { answer: "not-known", cause: "wrong-type" };
const UNWRITTEN: MachineKindAnswer = { answer: "not-known", cause: "not-written" };
const REFUSED = 'devmachinepools.infrastructure.cluster.x-k8s.io is forbidden: User "u" cannot list the resource.';
const NOT_FOUND = "No DevMachinePool named pool in the namespace default, which was read.";
const DEFINITION_REFUSED = "Its definition could not be read: customresourcedefinitions is forbidden.";
const notRead = (why: string): MachineKindAnswer => ({ answer: "not-known", cause: "not-read", why });

const POOL_OF_WITH = "freelens-capi-machine-pools-mp-0-th24z";

// A pool at 0 replicas with no Machine, to which the model gives Healthy and no note.
function atZero(pool: MachinePoolObject): KubeObjectData {
  return withStatus(withSpec(pool, { replicas: 0 }), {
    replicas: 0,
    readyReplicas: 0,
    availableReplicas: 0,
    upToDateReplicas: 0,
    nodeRefs: [],
  });
}

describe("the field of P6, status.infrastructureMachineKind of the infrastructure pool", () => {
  it("answers a kind for a text that is not empty, as the DevMachinePool of machine-pools holds it", () => {
    expect(machineKindOf(infrastructureOf(WITH_MACHINES))).toEqual({ answer: "kind", kind: "DevMachine" });
    expect(machineKindOf(infrastructure({ infrastructureMachineKind: "AnyMachine" }))).toEqual({
      answer: "kind",
      kind: "AnyMachine",
    });
  });

  it("answers no kind for a field that is missing or empty, as the DevMachinePool of machine-pool-without-machines", () => {
    expect(machineKindOf(infrastructureOf(WITHOUT_MACHINES))).toEqual(NONE);
    expect(machineKindOf(infrastructure({ infrastructureMachineKind: "" }))).toEqual(NONE);
    expect(machineKindOf(infrastructure({}))).toEqual(NONE);
  });

  it("answers not known, its status not written, for an infrastructure pool with no status at all, as the DevMachinePool of no-status, and never none", () => {
    expect(machineKindOf(infrastructureOf(NO_STATUS))).toEqual(UNWRITTEN);
    expect(machineKindOf(infrastructure(undefined))).toEqual(UNWRITTEN);
  });

  it("answers not known for a value of a type that is not text, never a kind and never none", () => {
    for (const value of [3, true, ["DevMachine"], { kind: "DevMachine" }]) {
      expect(machineKindOf(infrastructure({ infrastructureMachineKind: value }))).toEqual(WRONG_TYPE);
    }
  });

  it("answers not known with why for an object that the view did not read, and pending while its read has no answer", () => {
    expect(machineKindOf({ state: "unread", why: REFUSED })).toEqual(notRead(REFUSED));
    expect(machineKindOf({ state: "pending" })).toEqual(PENDING);
  });

  it("gives the word of the counters: Machines for a kind, replicas for none and for not known, pending while it loads", () => {
    expect(countersWordOf(KIND)).toBe("Machines");
    expect(countersWordOf(NONE)).toBe("replicas");
    expect(countersWordOf(notRead(NOT_FOUND))).toBe("replicas");
    expect(countersWordOf(WRONG_TYPE)).toBe("replicas");
    expect(countersWordOf(UNWRITTEN)).toBe("replicas");
    expect(countersWordOf(PENDING)).toBe("pending");
  });
});

// The read of a view, in the place of the object that the cases above write: the infrastructure pools of the kinds that
// its MachinePools name, by their namespace and their name (P6, "The reads"), which the page and the panel share.
describe("how a view read the infrastructure pool that each of its pools names (P6, The reads)", () => {
  const ID = "infrastructure.cluster.x-k8s.io/DevMachinePool";
  const KEY = "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devmachinepools";
  const FAILURE: ReadFailure = { refused: true, message: REFUSED };
  const objects = ALL.flatMap((state) => fixtureSet(state));
  const poolOf = (state: string) => ofKind<MachinePoolObject>(fixtureSet(state), "MachinePool")[0];

  // The reads after a load of the kind in the namespaces of the fixtures, or while that load runs.
  function readsOf(options: { failures?: readonly ReadFailure[]; running?: boolean } = {}): ReadsState {
    const namespaces = [...new Set(objects.map((object) => object.metadata.namespace ?? ""))];
    const events: ReadEvent[] = [
      { type: "filter-changed", namespaces, selectedAll: false },
      { type: "load-started", kind: KEY, id: 1, namespaces },
      ...(options.failures ?? []).map((failure): ReadEvent => ({ type: "load-failed", kind: KEY, id: 1, failure })),
      ...(options.running
        ? []
        : [{ type: "load-ended", kind: KEY, id: 1, overWholeCluster: false, followed: true, at: CAPTURE } as const]),
    ];

    return events.reduce(reduceReads, NO_READS);
  }

  function kindsOf(kind: Partial<ProviderKindObjects> = {}): ReadonlyMap<string, ProviderKindObjects> {
    const items = objects.filter((object) => object.kind === "DevMachinePool") as unknown as KubeObjectData[];

    return new Map([[ID, { key: KEY, items, resolution: resolved(ID), ...kind }]]);
  }

  it("is the object that the pool names, in the namespace of the pool, handed on as it is", () => {
    const inBoth = [WITH_MACHINES, WITHOUT_MACHINES].map(
      (state) => ofKind<KubeObjectData>(fixtureSet(state), "DevMachinePool")[0],
    );
    // An infrastructure pool of the same name in the namespace of the other set, which the view read too.
    const namesake = withMetadata(inBoth[0], { namespace: inBoth[1].metadata.namespace });
    const readOf = infrastructurePoolReads(readsOf(), kindsOf({ items: [namesake, ...inBoth] }));

    expect(readOf(poolOf(WITH_MACHINES))).toEqual({ state: "found", object: inBoth[0] });
    expect(readOf(poolOf(WITHOUT_MACHINES))).toEqual({ state: "found", object: inBoth[1] });
    expect(machineKindOf(readOf(poolOf(WITH_MACHINES)))).toEqual(KIND);
    expect(machineKindOf(readOf(poolOf(WITHOUT_MACHINES)))).toEqual(NONE);
  });

  it("is pending while the definition of its kind, or the store of the kind, has not answered yet", () => {
    const pool = poolOf(WITH_MACHINES);

    for (const readOf of [
      // The view has not started to read the kind that the pool names.
      infrastructurePoolReads(readsOf(), new Map()),
      infrastructurePoolReads(
        readsOf(),
        kindsOf({ key: undefined, items: [], resolution: { state: "pending", reference: resolved(ID).reference } }),
      ),
      infrastructurePoolReads(readsOf({ running: true }), kindsOf({ items: [] })),
    ]) {
      expect(readOf(pool)).toEqual({ state: "pending" });
    }
  });

  it("says why it is not read in the words of a reference, with the message of each answer that holds its kind back", () => {
    const pool = poolOf(WITH_MACHINES);
    const whyOf = (reads: ReadsState, kind: Partial<ProviderKindObjects> = {}) =>
      infrastructurePoolReads(reads, kindsOf(kind))(pool);

    expect(whyOf(readsOf({ failures: [FAILURE] }))).toEqual({
      state: "unread",
      why: `Its kind could not be read in the namespace of the Cluster. ${REFUSED}`,
    });
    expect(whyOf(readsOf(), { items: [] })).toEqual({
      state: "unread",
      why: "No such object is in the namespace of the Cluster.",
    });
    expect(
      whyOf(readsOf(), {
        key: undefined,
        items: [],
        resolution: {
          state: "unresolved",
          reference: resolved(ID).reference,
          reason: "definition-refused",
          failure: { refused: true, message: "customresourcedefinitions is forbidden" },
        },
      }),
    ).toEqual({
      state: "unread",
      why: "Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition. customresourcedefinitions is forbidden",
    });
    expect(whyOf(readsOf(), { key: undefined, items: [] })).toEqual({
      state: "unread",
      why: "This cluster does not serve this kind at the version that the contract label of its definition names.",
    });
  });

  it("says of a pool that names none that it names none", () => {
    const none = withSpec(poolOf(WITH_MACHINES), { template: { spec: { clusterName: "a", bootstrap: {} } } });

    expect(infrastructurePoolReads(readsOf(), kindsOf())(none)).toEqual({
      state: "unread",
      why: "The MachinePool names no infrastructure pool.",
    });
  });

  it("says of a pool that names a KubeadmConfig in its place, a kind that only the tree reads, that it does, and never waits for a read of it (P11)", () => {
    const config = withSpec(poolOf(WITH_MACHINES), {
      template: {
        spec: {
          clusterName: "a",
          bootstrap: {},
          infrastructureRef: { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfig", name: "a" },
        },
      },
    });
    const read = infrastructurePoolReads(readsOf(), new Map())(config);

    expect(read).toEqual({
      state: "unread",
      why: "The MachinePool names a KubeadmConfig in the place of its infrastructure pool, which only the tree reads.",
    });
    expect(countersWordOf(machineKindOf(read))).toBe("replicas");
  });
});

describe("the Cluster cell (The list, Cluster)", () => {
  it("is a link to the Cluster that the view read, sorted by the pair of the Cluster and the name (P13)", () => {
    expect(clusterCell(rowOf(WITH_MACHINES))).toEqual({
      text: "freelens-capi-machine-pools",
      link: true,
      tooltip: undefined,
      sort: ["freelens-capi-machine-pools", POOL_OF_WITH],
    });
  });

  it("is text with why when the view did not read the Cluster, in the words of the same column of the Machines", () => {
    const held = clusterCell(rowOf(WITH_MACHINES, { held: ["Cluster"] }));
    const gone = clusterCell(
      rowOf(WITH_MACHINES, { change: changing((pool) => withSpec(pool, { clusterName: "x" })) }),
    );

    expect(held).toMatchObject({ text: "freelens-capi-machine-pools", link: false });
    expect(held.tooltip).toBe(
      "The Clusters of this namespace could not be read, and are held back until a load of them ends well.",
    );
    expect(gone).toMatchObject({ text: "x", link: false });
    expect(gone.tooltip).toBe("No Cluster named x in the namespace freelens-capi-machine-pools, which was read.");
  });
});

describe("the Replicas cell (The list, Replicas; P4)", () => {
  it("shows the available of the desired, and every counter with the word of what it counts", () => {
    const kept = replicasCell(rowOf(WITH_MACHINES), KIND);
    const none = replicasCell(rowOf(WITHOUT_MACHINES), NONE);

    expect(kept.text).toBe("0/1");
    expect(kept.counters).toEqual([
      { label: "Desired", value: "1 Machine" },
      { label: "Current", value: "1 Machine" },
      { label: "Ready", value: "0 Machines" },
      { label: "Available", value: "0 Machines" },
      { label: "Up to date", value: "1 Machine" },
    ]);
    expect(none.text).toBe("1/1");
    expect(none.counters.map((counter) => counter.value)).toEqual(Array(5).fill("1 replica"));
  });

  it("shows N/A in the place of a number that is not written, with not written yet in its counter", () => {
    const row = rowOf(NO_STATUS);
    const cell = replicasCell(row, KIND);
    const unset = replicasCell({ ...row, pool: withSpec(row.pool, { replicas: undefined }) }, KIND);

    expect(cell.text).toBe("N/A/1");
    expect(cell.counters.slice(1).map((counter) => counter.value)).toEqual(Array(4).fill("N/A, not written yet"));
    expect(cell.counters[0]).toEqual({ label: "Desired", value: "1 Machine" });
    expect(unset.text).toBe("N/A");
  });

  it("words the counters Machines where the infrastructure pool names a kind, with Machines and with none", () => {
    for (const state of [WITH_MACHINES, WITHOUT_MACHINES]) {
      const cell = replicasCell(rowOf(state), KIND);

      expect(cell.word).toBe("Machines");
      expect(cell.line).toEqual([
        "Ready, Available and Up to date count the Machines of the pool whose Ready, Available and UpToDate is True.",
        "Current is the count that its infrastructure pool reports.",
      ]);
    }
  });

  it("words them replicas where it names no kind, and says what each copies", () => {
    const cell = replicasCell(rowOf(WITHOUT_MACHINES), NONE);

    expect(cell.word).toBe("replicas");
    expect(cell.line).toEqual([
      "Its provider keeps no Machines for the pool.",
      "Ready and Available copy Current, whatever the readiness of the Nodes.",
      "Up to date copies Desired.",
      "Current is the count that its infrastructure pool reports.",
    ]);
  });

  it.each([
    ["refused", REFUSED],
    ["not found", NOT_FOUND],
    ["with its definition refused", DEFINITION_REFUSED],
  ])(
    "words them replicas where the infrastructure pool is %s, with Not read. and why, and nothing of what they copy",
    (_, why) => {
      // A pool with Machines whose field the view does not know reads replicas too.
      const cell = replicasCell(rowOf(WITH_MACHINES), notRead(why));

      expect(cell.word).toBe("replicas");
      expect(cell.counters[0].value).toBe("1 replica");
      expect(cell.line).toEqual([`Not read. ${why}`, "The infrastructure pool tells what these counters count."]);
      expect(cell.line.join(" ")).not.toMatch(/cop(?:y|ies)/);
    },
  );

  it("says Not read. once when the words of the page start with it", () => {
    expect(replicasCell(rowOf(WITH_MACHINES), notRead(`Not read. ${NOT_FOUND}`)).line[0]).toBe(
      `Not read. ${NOT_FOUND}`,
    );
  });

  it("words them replicas where the field is of a type that is not text, with the sentence of the wrong type", () => {
    const cell = replicasCell(rowOf(WITH_MACHINES), WRONG_TYPE);

    expect(cell.word).toBe("replicas");
    expect(cell.line).toEqual([
      "The field status.infrastructureMachineKind holds a value of the wrong type, read as unknown.",
      "The infrastructure pool tells what these counters count.",
    ]);
    expect(cell.line.join(" ")).not.toMatch(/cop(?:y|ies)|Not read/);
  });

  it("words them replicas for an infrastructure pool with no status, says that the field is not written yet, in its line and in the note of the Condition, and shows no row of ready Nodes", () => {
    const cell = replicasCell(rowOf(NO_STATUS), UNWRITTEN);

    expect(cell.word).toBe("replicas");
    expect(cell.line).toEqual([
      "The field status.infrastructureMachineKind is not written yet.",
      "The infrastructure pool tells what these counters count.",
    ]);
    expect(cell.readyNodes).toBeUndefined();
    expect(noMachinesWords(UNWRITTEN)).toEqual([
      "This MachinePool has no Machines.",
      "The field status.infrastructureMachineKind is not written yet.",
    ]);
  });

  it("gives no word and no line while the read is pending, never Not read., and the numbers show", () => {
    const cell = replicasCell(rowOf(WITH_MACHINES), PENDING);

    expect(cell.word).toBe("pending");
    expect(cell.line).toEqual([]);
    expect(cell.text).toBe("0/1");
    expect(cell.counters.map((counter) => counter.value)).toEqual(["1", "1", "0", "0", "1"]);
    expect(JSON.stringify(cell)).not.toContain("Not read");
  });

  it("takes the word of a pool at 0 replicas with no Machine, and of one with no status, from the same four cases", () => {
    const zero = rowOf(WITHOUT_MACHINES, { change: changing(atZero) });
    const bare = rowOf(NO_STATUS);

    for (const row of [zero, bare]) {
      expect(replicasCell(row, KIND).word).toBe("Machines");
      expect(replicasCell(row, NONE).word).toBe("replicas");
      expect(replicasCell(row, notRead(REFUSED)).word).toBe("replicas");
      expect(replicasCell(row, WRONG_TYPE).word).toBe("replicas");
      expect(replicasCell(row, PENDING).word).toBe("pending");
    }
    expect(replicasCell(zero, KIND).counters[0].value).toBe("0 Machines");
    expect(replicasCell(zero, NONE).text).toBe("0/0");
  });

  it("reads the counters of the pools of machine-pool-states: Machines for the one whose provider has made none yet, replicas for the others", () => {
    const textsOf = (pool: StatePool) => {
      const cell = replicasCell(stateRow(pool), machineKindOf(stateInfrastructure(pool)));

      return [cell.text, ...cell.counters.map(({ value }) => value)];
    };

    expect(textsOf("noMachineYet")).toEqual([
      "0/2",
      "2 Machines",
      "2 Machines",
      "0 Machines",
      "0 Machines",
      "0 Machines",
    ]);
    // Its up to date copies the replicas asked, whatever it runs.
    expect(textsOf("scalingUp")).toEqual(["3/5", "5 replicas", "3 replicas", "3 replicas", "3 replicas", "5 replicas"]);
    expect(textsOf("provisioning")).toEqual([
      "N/A/1",
      "1 replica",
      "N/A, not written yet",
      "N/A, not written yet",
      "N/A, not written yet",
      "1 replica",
    ]);
  });

  it("holds who sets the replicas, for the tooltip after the desired (P7), and the row of the ready Nodes (P16)", () => {
    const row = rowOf(WITHOUT_MACHINES);
    const cell = replicasCell(row, NONE);

    expect(cell.setBy).toEqual(replicasSetBy(row.pool, row.cluster));
    expect(cell.setBy.text).toBe("set by the topology of its Cluster");
    expect(cell.readyNodes?.text).toBe("Ready Nodes: 0 of 1");
    for (const answer of [KIND, PENDING, WRONG_TYPE, notRead(REFUSED)]) {
      expect(replicasCell(row, answer).readyNodes).toBeUndefined();
    }
  });

  it("sorts by the available, then the desired, a number that is not written last (SPEC-0004, P28)", () => {
    expect(replicasCell(rowOf(WITH_MACHINES), KIND).sort).toEqual([0, 1]);
    expect(replicasCell(rowOf(WITHOUT_MACHINES), NONE).sort).toEqual([1, 1]);
    expect(replicasCell(rowOf(NO_STATUS), NONE).sort).toEqual([Number.POSITIVE_INFINITY, 1]);
  });
});

describe("who sets the replicas (P7)", () => {
  const row = rowOf(WITH_MACHINES);
  const annotated = (pool: MachinePoolObject, value: string, key = "cluster.x-k8s.io/replicas-managed-by") =>
    withMetadata(pool, { annotations: { ...pool.metadata.annotations, [key]: value } }) as MachinePoolObject;
  const unowned = withMetadata(row.pool, { labels: { "cluster.x-k8s.io/cluster-name": "c" } }) as MachinePoolObject;

  it("says set by the topology of its Cluster, a link, when the item of the topology sets replicas", () => {
    for (const each of [row, stateRow("scalingUp")]) {
      expect(replicasSetBy(each.pool, each.cluster)).toEqual({
        answers: [{ text: "set by the topology of its Cluster", tooltip: [], target: "cluster" }],
        text: "set by the topology of its Cluster",
        tooltip: [],
        bounds: undefined,
        search: ["set by the topology of its Cluster"],
        pending: false,
      });
    }
  });

  it("says not set by the topology when that item leaves them unset", () => {
    const unset = stateRow("twoVersions");
    const setBy = replicasSetBy(unset.pool, unset.cluster);

    expect(setBy.answers).toEqual([{ text: "not set by the topology", tooltip: [] }]);
    expect(setBy.tooltip).toEqual([]);
  });

  it("says no entry of the topology found, with which of the three holds", () => {
    const noTopology = rowOf(WITH_MACHINES, {
      change: changingCluster((cluster) => withSpec(cluster, { topology: undefined })),
    });
    // The topology dropped its item, so it deletes the pool.
    const otherName = stateRow("deleting");
    const noLabel = withMetadata(row.pool, {
      labels: { "topology.cluster.x-k8s.io/owned": "" },
    }) as MachinePoolObject;

    expect(replicasSetBy(noTopology.pool, noTopology.cluster)).toMatchObject({
      text: "no entry of the topology found",
      tooltip: ["Its Cluster has no topology."],
    });
    expect(replicasSetBy(noTopology.pool, noTopology.cluster).answers).toEqual([
      { text: "no entry of the topology found", tooltip: ["Its Cluster has no topology."] },
    ]);
    expect(replicasSetBy(noLabel, row.cluster)).toMatchObject({
      text: "no entry of the topology found",
      tooltip: ["The MachinePool carries no label topology.cluster.x-k8s.io/pool-name."],
    });
    expect(replicasSetBy(otherName.pool, otherName.cluster)).toMatchObject({
      text: "no entry of the topology found",
      tooltip: ["No item of spec.topology.workers.machinePools of its Cluster is named removed."],
    });
  });

  it("says Not read. and why when the view did not read the Cluster, never another answer", () => {
    for (const cluster of ["held", "not-read", "not-found", "not-served"] as const) {
      const setBy = replicasSetBy(row.pool, cluster);

      expect(setBy.answers).toEqual([{ text: "Not read.", tooltip: setBy.tooltip }]);
      expect(setBy.tooltip).toHaveLength(1);
      expect(setBy.pending).toBe(false);
    }
    expect(replicasSetBy(row.pool, "not-found").tooltip).toEqual([
      "No Cluster named freelens-capi-machine-pools in the namespace freelens-capi-machine-pools, which was read.",
    ]);
  });

  it("gives no answer of the topology while the Clusters load, and says that it is pending, never Not read.", () => {
    const setBy = replicasSetBy(row.pool, "pending");

    expect(setBy).toMatchObject({ answers: [], text: undefined, tooltip: [], search: [], pending: true });
    expect(replicasSetBy(unowned, "pending").pending).toBe(false);
  });

  it("says set outside Cluster API for the annotation with a value, followed by the value, and with an empty one", () => {
    const autoscaled = stateRow("autoscaled");
    const setBy = replicasSetBy(autoscaled.pool, autoscaled.cluster);

    expect(setBy).toMatchObject({
      tooltip: ["The number asked then follows what is observed, and is not a target."],
      search: ["set outside Cluster API: external-autoscaler", "Autoscaler bounds: 2 to 6"],
    });
    expect(setBy.answers).toEqual([
      {
        text: "set outside Cluster API: external-autoscaler",
        tooltip: ["The number asked then follows what is observed, and is not a target."],
      },
    ]);
    expect(replicasSetBy(annotated(unowned, ""), row.cluster).text).toBe("set outside Cluster API");
  });

  it("says nothing for the annotation set to false, and nothing for a pool with neither", () => {
    expect(replicasSetBy(annotated(unowned, "false"), row.cluster)).toMatchObject({ answers: [], text: undefined });
    expect(replicasSetBy(unowned, row.cluster)).toEqual({
      answers: [],
      text: undefined,
      tooltip: [],
      bounds: undefined,
      search: [],
      pending: false,
    });
  });

  it("gives both, that of the topology first, with the tooltip of both", () => {
    expect(replicasSetBy(annotated(row.pool, "true"), row.cluster)).toMatchObject({
      text: "set by the topology of its Cluster, set outside Cluster API: true",
      tooltip: [
        "The topology writes the number into the MachinePool. The annotation marks the scaling of its instances as made outside Cluster API, which the phase reads.",
      ],
    });
    // Each answer keeps its own tooltip, and the topology alone names an object that the details link.
    expect(replicasSetBy(annotated(row.pool, "true"), row.cluster).answers).toEqual([
      { text: "set by the topology of its Cluster", tooltip: [], target: "cluster" },
      {
        text: "set outside Cluster API: true",
        tooltip: [
          "The topology writes the number into the MachinePool. The annotation marks the scaling of its instances as made outside Cluster API, which the phase reads.",
        ],
      },
    ]);
    expect(replicasSetBy(annotated(row.pool, ""), row.cluster).text).toBe(
      "set by the topology of its Cluster, set outside Cluster API",
    );
    // "Not read." leaves its full stop before the comma that joins the two answers, and keeps it alone and as a word of
    // the search.
    expect(replicasSetBy(annotated(row.pool, "true"), "not-read")).toMatchObject({
      text: "Not read, set outside Cluster API: true",
      search: ["Not read.", "set outside Cluster API: true"],
    });
    expect(replicasSetBy(row.pool, "not-read").text).toBe("Not read.");
  });

  it("shows the bounds of an autoscaler with both annotations, with one, N/A for the other, and none with neither", () => {
    const min = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size";
    const max = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size";
    const autoscaled = stateRow("autoscaled");
    const bounds = {
      text: "Autoscaler bounds: 2 to 6",
      tooltip:
        "The bounds are those that the annotations of the object give to an autoscaler. The view does not read whether one runs.",
    };

    expect(replicasSetBy(autoscaled.pool, autoscaled.cluster).bounds).toEqual(bounds);
    // The bounds alone, with no answer on who sets the replicas.
    expect(replicasSetBy(annotated(annotated(unowned, "2", min), "6", max), row.cluster)).toMatchObject({
      answers: [],
      bounds,
      search: ["Autoscaler bounds: 2 to 6"],
    });
    expect(replicasSetBy(annotated(unowned, "2", min), row.cluster).bounds?.text).toBe("Autoscaler bounds: 2 to N/A");
    expect(replicasSetBy(annotated(unowned, "9", max), row.cluster).bounds?.text).toBe("Autoscaler bounds: N/A to 9");
    expect(replicasSetBy(unowned, row.cluster).bounds).toBeUndefined();
  });

  it("holds the words of the view as SPEC-0009, P8 and SPEC-0010, P7 write them", () => {
    expect(REPLICA_WORDS.setByTopology).toBe("set by the topology of its Cluster");
    expect(REPLICA_WORDS.notSetByTopology).toBe("not set by the topology");
    expect(REPLICA_WORDS.noTopologyEntry).toBe("no entry of the topology found");
    expect(MACHINE_POOL_WORDS.setOutside).toBe("set outside Cluster API");
    expect(MACHINE_POOL_WORDS.nodes).toBe("Nodes");
    expect(MACHINE_POOL_WORDS.readyNodes("0", "1")).toBe("Ready Nodes: 0 of 1");
    expect(MACHINE_POOL_WORDS.deleting).toBe("No health: the MachinePool is deleting");
    expect(MACHINE_POOL_WORDS.featureGate).toBe(
      "MachinePools need the feature gate MachinePool of Cluster API, which is on by default.",
    );
  });
});

describe("the row of the ready Nodes (P16)", () => {
  const { pool } = rowOf(WITHOUT_MACHINES);
  const block = (counters: Record<string, unknown>) =>
    withStatus(pool, { deprecated: { v1beta1: { conditions: [], ...counters } } });

  it("reads the three counters of the deprecated block, with the label deprecated", () => {
    const row = readyNodesRow(block({ readyReplicas: 2, availableReplicas: 1, unavailableReplicas: 1 }), NONE);

    expect(row?.text).toBe("Ready Nodes: 2 of 1");
    expect(row?.label).toBe("deprecated");
    expect(row?.tooltip.slice(0, 2)).toEqual([
      "Available (deprecated), the Nodes ready for at least minReadySeconds: 1",
      "Unavailable (deprecated): 1",
    ]);
  });

  it("reads a counter that the block leaves out as 0: 0 of 1 on the pool of machine-pool-without-machines", () => {
    const row = readyNodesRow(pool, NONE);

    expect(row?.text).toBe("Ready Nodes: 0 of 1");
    expect(row?.tooltip.slice(0, 2)).toEqual([
      "Available (deprecated), the Nodes ready for at least minReadySeconds: 0",
      "Unavailable (deprecated): 1",
    ]);
  });

  it("reads N/A, with not written yet, with no deprecated block and with no status.replicas", () => {
    const noBlock = readyNodesRow(withStatus(pool, { deprecated: undefined }), NONE);
    const noReplicas = readyNodesRow(withStatus(pool, { replicas: undefined }), NONE);

    expect(noBlock?.text).toBe("Ready Nodes: N/A of 1");
    expect(noBlock?.tooltip).toContain("Ready (deprecated): N/A, not written yet");
    expect(noBlock?.tooltip).toContain("Unavailable (deprecated): N/A, not written yet");
    expect(noReplicas?.text).toBe("Ready Nodes: 0 of N/A");
    expect(noReplicas?.tooltip).toContain("Current: N/A, not written yet");
    expect(readyNodesRow(rowOf(NO_STATUS).pool, NONE)?.text).toBe("Ready Nodes: N/A of N/A");
  });

  it("says what the controller last counted, and never that the Nodes are ready now", () => {
    const tooltip = readyNodesRow(pool, NONE)?.tooltip.join(" ") ?? "";

    expect(tooltip).toContain(
      "The controller counted them from the Nodes of the provider IDs of the pool when it last wrote the Node references.",
    );
    expect(tooltip).toContain("a Node that turned not ready since still counts as ready");
    expect(tooltip).not.toMatch(/are ready now|is ready now/);
  });

  it("shows for no other case of P4", () => {
    for (const answer of [KIND, PENDING, WRONG_TYPE, notRead(REFUSED)]) {
      expect(readyNodesRow(pool, answer)).toBeUndefined();
    }
  });
});

describe("the Nodes cell (The list, Nodes; P4)", () => {
  const { pool } = rowOf(WITH_MACHINES);
  const references = (count: number) =>
    withStatus(pool, { nodeRefs: Array.from({ length: count }, (_, index) => ({ kind: "Node", name: `n-${index}` })) });

  it("shows the number of the references, with their names in its tooltip", () => {
    expect(nodesCell(pool)).toEqual({ text: "1", tooltip: ["freelens-capi-machine-pools-worker-bpnyd0"], sort: 1 });
  });

  it("shows 0 for a status with no reference, and N/A with not written yet for a pool with no status, sorted last", () => {
    expect(nodesCell(stateRow("provisioning").pool)).toEqual({ text: "0", tooltip: [], sort: 0 });
    expect(nodesCell(rowOf(NO_STATUS).pool)).toEqual({
      text: "N/A",
      tooltip: ["not written yet"],
      sort: Number.POSITIVE_INFINITY,
    });
  });

  it("names the first five Nodes and how many more there are", () => {
    expect(nodesCell(references(5)).tooltip).toEqual(["n-0", "n-1", "n-2", "n-3", "n-4"]);
    // In the order of the status, which nothing sorts.
    expect(nodesCell(stateRow("many").pool)).toEqual({
      text: "30",
      tooltip: [
        "freelens-capi-pool-states-worker-nlnn7r",
        "freelens-capi-pool-states-worker-wvmx8k",
        "freelens-capi-pool-states-worker-bjlzlw",
        "freelens-capi-pool-states-worker-xbrrm9",
        "freelens-capi-pool-states-worker-2ncp6f",
        "and 25 more",
      ],
      sort: 30,
    });
  });

  it("counts a reference with no name, and shows N/A in the place of its name", () => {
    expect(nodesCell(withStatus(pool, { nodeRefs: [{ kind: "Node" }, { name: "n" }] }))).toEqual({
      text: "2",
      tooltip: ["N/A", "n"],
      sort: 2,
    });
  });
});

describe("the Version cell (P5)", () => {
  const { pool } = rowOf(WITH_MACHINES);
  const reporting = (...versions: (readonly [string, number])[]) =>
    withStatus(pool, { versions: versions.map(([version, replicas]) => ({ version, replicas })) });

  it("shows the version wanted alone when the status reports no other, with the count in the word of P4", () => {
    expect(versionCell(pool, "Machines")).toEqual({
      text: "v1.37.0",
      wanted: "v1.37.0",
      reported: ["v1.37.0"],
      tooltip: ["Wanted: v1.37.0", "Reported: v1.37.0: 1 Machine"],
    });
    expect(versionCell(pool, "replicas").tooltip[1]).toBe("Reported: v1.37.0: 1 replica");
    expect(versionCell(pool, "pending").tooltip[1]).toBe("Reported: v1.37.0: 1");
  });

  it("shows both when the status reports another version", () => {
    expect(versionCell(reporting(["v1.36.4", 2]), "Machines").text).toBe("wanted v1.37.0, reported v1.36.4");
  });

  it("shows the two versions that a pool under an upgrade reports, with the instances of each", () => {
    expect(versionCell(stateRow("twoVersions").pool, "replicas")).toEqual({
      text: "wanted v1.37.0, reported v1.36.4, v1.37.0",
      wanted: "v1.37.0",
      reported: ["v1.36.4", "v1.37.0"],
      tooltip: ["Wanted: v1.37.0", "Reported: v1.36.4: 1 replica, v1.37.0: 1 replica"],
    });
  });

  it("shows several versions reported in the order of the status, as written, and never sorts them again", () => {
    const cell = versionCell(reporting(["v1.37.0", 1], ["v1.36.4", 2], ["not-a-version", 1]), "Machines");

    expect(cell.text).toBe("wanted v1.37.0, reported v1.37.0, v1.36.4, not-a-version");
    expect(cell.reported).toEqual(["v1.37.0", "v1.36.4", "not-a-version"]);
    expect(cell.tooltip[1]).toBe("Reported: v1.37.0: 1 Machine, v1.36.4: 2 Machines, not-a-version: 1 Machine");
  });

  it("shows both for a version reported with build metadata, compared by its text alone", () => {
    expect(versionCell(reporting(["v1.37.0+build.1", 1]), "replicas").text).toBe(
      "wanted v1.37.0, reported v1.37.0+build.1",
    );
  });

  it("shows the version wanted with none reported, and says so in its tooltip", () => {
    expect(versionCell(rowOf(NO_STATUS).pool, "Machines")).toEqual({
      text: "v1.37.0",
      wanted: "v1.37.0",
      reported: [],
      tooltip: ["Wanted: v1.37.0", "Reported: N/A, not written yet"],
    });
  });

  it("shows N/A with not set when no version is wanted", () => {
    const template = { ...pool.spec, template: { spec: { clusterName: "c" } } };
    const cell = versionCell({ ...pool, spec: template } as KubeObjectData, "Machines");

    expect(cell.text).toBe("N/A");
    expect(cell.wanted).toBeUndefined();
    expect(cell.tooltip[0]).toBe("Wanted: not set");
  });

  it("carries no mark of UpToDate", () => {
    expect(Object.keys(versionCell(pool, "Machines")).sort()).toEqual(["reported", "text", "tooltip", "wanted"]);
  });
});

describe("the Activity cell (The list, Activity)", () => {
  it("is never Idle: Unknown, alone or after the others, with why a pool gives no more", () => {
    for (const row of rowsOf(ALL)) {
      const cell = poolActivityCell(row.status);
      const last = cell.marks.at(-1);

      expect(cell.marks.map((mark) => mark.word)).not.toContain("Idle");
      expect(last).toMatchObject({
        word: "Unknown",
        tone: "vague",
        why: "A MachinePool writes neither RollingOut nor Remediating, so whether it rolls out or remediates cannot be read.",
      });
    }
    // The pool of machine-pools provisions: Unknown comes after it.
    expect(poolActivityCell(rowOf(WITH_MACHINES).status).marks.map((mark) => mark.word)).toEqual([
      "Provisioning",
      "Unknown",
    ]);
  });

  it("shows Deleting alone for a deleting pool", () => {
    expect(poolActivityCell(stateRow("deleting").status).marks.map((mark) => mark.word)).toEqual(["Deleting"]);
  });

  it.each([
    ["scalingUp", ["Scaling up", "Unknown"]],
    // More instances than asked, set outside Cluster API: no Scaling down.
    ["autoscaled", ["Unknown"]],
    ["paused", ["Paused", "Unknown"]],
    ["provisioning", ["Provisioning", "Unknown"]],
    ["noMachineYet", ["Unknown"]],
  ] as const)("shows Unknown after the activities of the pool %s of machine-pool-states", (pool, words) => {
    expect(poolActivityCell(stateRow(pool).status).marks.map((mark) => mark.word)).toEqual(words);
  });
});

describe("the Condition cell (The list, Condition; P4, P17)", () => {
  it("is Unknown for a pool with no Machine that is asked replicas, with the note in the sentence of its case", () => {
    const row = rowOf(WITHOUT_MACHINES);

    expect(conditionCell(stateRow("noMachineYet"), machineKindOf(stateInfrastructure("noMachineYet")))).toMatchObject({
      mark: { word: "Unknown", tone: "vague" },
      tooltip: [
        "This MachinePool has no Machines yet: its provider keeps Machines for it, as DevMachine, and has made none.",
      ],
      notePending: false,
    });
    expect(conditionCell(row, NONE)).toMatchObject({
      mark: { word: "Unknown", tone: "vague" },
      tooltip: [
        "This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.",
      ],
      notePending: false,
    });
    expect(conditionCell(row, KIND).tooltip).toEqual([
      "This MachinePool has no Machines yet: its provider keeps Machines for it, as DevMachine, and has made none.",
    ]);
    expect(conditionCell(row, notRead(REFUSED)).tooltip).toEqual([
      "This MachinePool has no Machines.",
      `Not read. ${REFUSED}`,
    ]);
    expect(conditionCell(row, WRONG_TYPE).tooltip).toEqual([
      "This MachinePool has no Machines.",
      "The field status.infrastructureMachineKind holds a value of the wrong type, read as unknown.",
    ]);
  });

  it("holds no sentence while the read of the field is pending, and says that the note is pending", () => {
    const cell = conditionCell(rowOf(WITHOUT_MACHINES), PENDING);

    expect(cell).toMatchObject({ mark: { word: "Unknown" }, tooltip: [], notePending: true });
    expect(conditionCell(rowOf(WITH_MACHINES), PENDING).notePending).toBe(false);
  });

  it("is Unknown with the note that the Machines were not read, whatever the infrastructure pool says", () => {
    const row = rowOf(WITHOUT_MACHINES, { held: ["Machine"] });

    for (const answer of [KIND, NONE, PENDING]) {
      expect(conditionCell(row, answer)).toMatchObject({
        mark: { word: "Unknown" },
        tooltip: ["Not read, so not given to the status model: its Machines."],
        notePending: false,
      });
    }
  });

  it("is Healthy at 0 replicas with no Machine, with no note, and Unknown with no note for a pool with no status", () => {
    expect(conditionCell(rowOf(WITHOUT_MACHINES, { change: changing(atZero) }), NONE)).toMatchObject({
      mark: { word: "Healthy", tone: "ok" },
      tooltip: [],
      notePending: false,
    });
    expect(conditionCell(rowOf(NO_STATUS), NONE)).toMatchObject({ mark: { word: "Unknown" }, tooltip: [] });
  });

  it("takes the health of a pool with Machines from the model, never from the field", () => {
    const row = rowOf(WITH_MACHINES);

    for (const answer of [KIND, NONE, PENDING, WRONG_TYPE]) {
      expect(conditionCell(row, answer)).toMatchObject({ mark: { word: "Unhealthy" }, tooltip: [] });
    }
  });

  it("is N/A for a deleting pool, with No health: the MachinePool is deleting (P17)", () => {
    const cell = conditionCell(stateRow("deleting"), machineKindOf(stateInfrastructure("deleting")));

    expect(cell.mark).toBeUndefined();
    expect(cell.none).toBe("deleting");
    expect(cell.tooltip).toEqual(["No health: the MachinePool is deleting"]);
  });

  it("carries stale with its cause, and the mark Controller not available with the time of a read made once", () => {
    const paused = conditionCell(
      rowOf(WITH_MACHINES, { change: changingCluster((cluster) => withSpec(cluster, { paused: true })) }),
      KIND,
    );
    const providers = providersOf(
      source("deployments", [providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "False")], {
        notFollowed: true,
        readAt: CAPTURE,
      }),
    );
    const stale = conditionCell(rowOf(WITH_MACHINES, { providers }), KIND);

    expect(conditionCell(rowOf(WITH_MACHINES), KIND).stale).toEqual([]);
    expect(paused.stale.map((cause) => cause.cause)).toEqual(["Paused"]);
    // The pool that its own annotation pauses, its Cluster not paused.
    expect(conditionCell(stateRow("paused"), NONE).stale.map((cause) => cause.cause)).toEqual(["Paused"]);
    expect(stale.stale).toMatchObject([{ cause: "Controller not available", readOnce: CAPTURE }]);
    expect(rowCells(rowOf(WITH_MACHINES, { providers }), infrastructureOf(WITH_MACHINES)).search).toContain("stale");
  });
});

describe("the Status cell (The list, Status; P4, P17)", () => {
  it("says the available of the desired in the word of P4", () => {
    const row = rowOf(WITH_MACHINES);

    expect(statusCell(row, KIND)).toEqual({
      state: "counts",
      available: "0",
      replicas: "1",
      word: "Machines",
      text: "0 of 1 Machines available",
    });
    // A pool with Machines whose field the view does not know reads replicas.
    expect(statusCell(row, notRead(REFUSED))).toMatchObject({ word: "replicas", text: "0 of 1 replicas available" });
    expect(statusCell(row, WRONG_TYPE)).toMatchObject({ text: "0 of 1 replicas available" });
    expect(statusCell(rowOf(WITHOUT_MACHINES, { change: changing(atZero) }), NONE)).toMatchObject({
      state: "counts",
      text: "0 of 0 replicas available",
    });
  });

  it("holds no word while the read is pending, where the page shows the spinner", () => {
    expect(statusCell(rowOf(WITH_MACHINES), PENDING)).toEqual({
      state: "counts",
      available: "0",
      replicas: "1",
      word: "pending",
      text: "0 of 1 available",
    });
  });

  it("says the note of a pool with no Machine that is asked replicas, with the deprecated Ready in its tooltip", () => {
    const row = rowOf(WITHOUT_MACHINES);
    const sentence =
      "This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.";

    expect(statusCell(row, NONE)).toEqual({
      state: "note",
      sentence,
      tooltip: [sentence, "Ready (deprecated): False, WaitingForReplicasReady"],
      text: sentence,
    });
    expect(statusCell(row, notRead(NOT_FOUND))).toMatchObject({
      sentence: "This MachinePool has no Machines.",
      tooltip: [
        "This MachinePool has no Machines.",
        `Not read. ${NOT_FOUND}`,
        "Ready (deprecated): False, WaitingForReplicasReady",
      ],
    });
    expect(statusCell(row, PENDING)).toEqual({
      state: "note",
      sentence: undefined,
      tooltip: ["Ready (deprecated): False, WaitingForReplicasReady"],
      text: "",
    });
  });

  it("is N/A with not written yet for a pool with no status", () => {
    expect(statusCell(rowOf(NO_STATUS), KIND)).toEqual({ state: "none", text: "N/A", tooltip: "not written yet" });
  });

  it("is N/A for a deleting pool, with the tooltip of its Condition cell (P17)", () => {
    const row = stateRow("deleting");

    expect(statusCell(row, KIND)).toEqual({
      state: "none",
      text: "N/A",
      tooltip: conditionCell(row, KIND).tooltip[0],
    });
    expect(statusCell(row, KIND)).toMatchObject({ tooltip: "No health: the MachinePool is deleting" });
  });

  it("says the reason for a pool whose Machines the view could not read", () => {
    expect(statusCell(rowOf(WITH_MACHINES, { held: ["Machine"] }), KIND)).toEqual({
      state: "none",
      text: "Not read, so not given to the status model: its Machines.",
      tooltip: "Not read, so not given to the status model: its Machines.",
    });
  });
});

describe("the sort orders (P13; SPEC-0004, P28)", () => {
  const cells = () => ALL.map((state) => rowCells(rowOf(state), infrastructureOf(state)));
  const sorted = <T>(key: (cell: ReturnType<typeof rowCells>) => T, compare: (one: T, other: T) => number) =>
    [...cells()].sort((one, other) => compare(key(one), key(other))).map((cell) => cell.cluster.text);
  const pairs = (one: readonly (string | number)[], other: readonly (string | number)[]) => {
    for (let index = 0; index < one.length; index++) {
      if (one[index] !== other[index]) return one[index] < other[index] ? -1 : 1;
    }
    return 0;
  };

  it("sorts the Cluster column by the pair of the Cluster and the name", () => {
    const renamed = { change: changing((pool) => withMetadata(pool, { name: "a-pool" })) };
    const one = clusterCell(rowOf(WITH_MACHINES));
    const sameCluster = clusterCell(rowOf(WITH_MACHINES, renamed));
    // A pool of a Cluster that sorts later, whose own name sorts first: the Cluster decides.
    const laterCluster = clusterCell(rowOf(WITHOUT_MACHINES, renamed));

    expect(sorted((cell) => cell.cluster.sort, pairs)).toEqual([
      "freelens-capi-bootstrap-content",
      "freelens-capi-machine-pools",
      "freelens-capi-no-status",
      "freelens-capi-pool-without-machines",
    ]);
    expect(pairs(sameCluster.sort, one.sort)).toBe(-1);
    expect(laterCluster.sort).toEqual(["freelens-capi-pool-without-machines", "a-pool"]);
    expect(pairs(one.sort, laterCluster.sort)).toBe(-1);
  });

  it("sorts the Replicas by the available then the desired, and the Nodes with the pools with no status last", () => {
    expect(sorted((cell) => cell.replicas.sort, pairs)).toEqual([
      "freelens-capi-machine-pools",
      "freelens-capi-bootstrap-content",
      "freelens-capi-pool-without-machines",
      "freelens-capi-no-status",
    ]);
    expect(sorted((cell) => [cell.nodes.sort], pairs).at(-1)).toBe("freelens-capi-no-status");
  });

  it("sorts the Version by the version wanted, as versions sort, one that does not parse last", () => {
    const { pool } = rowOf(WITH_MACHINES);
    const wanting = (version: string) =>
      versionCell({ ...pool, spec: { ...pool.spec, template: { spec: { version } } } } as KubeObjectData, "Machines")
        .wanted;
    const wanted = ["v1.37.0", "not-a-version", "v1.9.0", "v1.36.4"].map(wanting);
    const ranks = versionRanks(wanted);

    expect([...wanted].sort((one, other) => (ranks.get(one ?? "") ?? 0) - (ranks.get(other ?? "") ?? 0))).toEqual([
      "v1.9.0",
      "v1.36.4",
      "v1.37.0",
      "not-a-version",
    ]);
  });

  it("sorts the Activity, the Condition and the Status by the orders of SPEC-0004, P28", () => {
    const numbers = (one: number, other: number) => one - other;
    const deletingRow = stateRow("deleting");

    // Provisioning, then Unknown alone; Unhealthy, then Unknown; the Status by its text.
    expect(sorted((cell) => cell.activity.sort, numbers)[0]).toBe("freelens-capi-machine-pools");
    expect(poolActivityCell(deletingRow.status).sort).toBeLessThan(poolActivityCell(rowOf(WITH_MACHINES).status).sort);
    expect(sorted((cell) => cell.health.sort, numbers)[0]).toBe("freelens-capi-machine-pools");
    expect(conditionCell(deletingRow, KIND).sort).toBeGreaterThan(conditionCell(rowOf(NO_STATUS), KIND).sort);
    expect(
      sorted(
        (cell) => cell.status.text,
        (one, other) => one.localeCompare(other),
      ),
    ).toEqual([
      "freelens-capi-machine-pools",
      "freelens-capi-no-status",
      "freelens-capi-bootstrap-content",
      "freelens-capi-pool-without-machines",
    ]);
  });
});

describe("the search (P13)", () => {
  const hosted = (pool: MachinePoolObject, uid: string, resourceVersion: string) =>
    withMetadata(pool, { uid, resourceVersion }) as MachinePoolObject;

  it("holds the words of every column of a row: the Cluster, the versions, the health, the activities that the model gives, never the Unknown of the Activity column, the Status", () => {
    const row = rowOf(WITH_MACHINES);

    // The Activity column of this pool reads Provisioning and Unknown: the Unknown that every pool that is not deleting
    // carries is no word of the search (P13).
    expect(rowCells(row, infrastructureOf(WITH_MACHINES)).activity.marks.map((mark) => mark.word)).toEqual([
      "Provisioning",
      "Unknown",
    ]);
    expect(rowCells(row, infrastructureOf(WITH_MACHINES)).search).toEqual([
      "freelens-capi-machine-pools",
      "v1.37.0",
      "v1.37.0",
      "Unhealthy",
      "Provisioning",
      "0 of 1 Machines available",
      "set by the topology of its Cluster",
    ]);
  });

  it("finds a pool by the name of a Node and by a provider ID, each list joined into one text", () => {
    const lists = new PoolSearchLists();
    const { pool } = rowOf(WITH_MACHINES);
    const many = withStatus(withSpec(pool, { providerIDList: ["docker:////a", "docker:////b"] }), {
      nodeRefs: [{ name: "node-a" }, { name: "node-b" }, { kind: "Node" }],
    });

    expect(lists.of(pool)).toEqual([
      "freelens-capi-machine-pools-worker-bpnyd0",
      "docker:////freelens-capi-machine-pools-worker-bpnyd0",
    ]);
    expect(lists.of(hosted(many as MachinePoolObject, "u-many", "1"))).toEqual([
      "node-a\nnode-b",
      "docker:////a\ndocker:////b",
    ]);
    expect(lists.of(rowOf(NO_STATUS).pool)).toEqual([]);
  });

  it("joins the lists once for each version of the pool, and again after a change", () => {
    const lists = new PoolSearchLists();
    const { pool } = rowOf(WITH_MACHINES);
    const first = lists.of(hosted(pool, "u-1", "10"));

    // The same texts, the same array, for the same `uid` and `resourceVersion`.
    expect(lists.of(hosted(pool, "u-1", "10"))).toBe(first);

    const changed = hosted(withStatus(pool, { nodeRefs: [{ name: "another" }] }) as MachinePoolObject, "u-1", "11");
    const second = lists.of(changed);

    expect(second).not.toBe(first);
    expect(second).toEqual(["another", "docker:////freelens-capi-machine-pools-worker-bpnyd0"]);
    expect(lists.of(changed)).toBe(second);
  });

  it("forgets a pool that is gone", () => {
    const lists = new PoolSearchLists();
    const { pool } = rowOf(WITH_MACHINES);
    const kept = hosted(pool, "u-kept", "1");
    const gone = hosted(pool, "u-gone", "1");

    const keptTexts = lists.of(kept);
    const goneTexts = lists.of(gone);

    lists.sweep(new Set([PoolSearchLists.idOf(kept)]));
    // The pool that stays keeps its texts, the same array; the one that is gone gets its texts joined anew.
    expect(lists.of(kept)).toBe(keptTexts);
    expect(lists.of(gone)).not.toBe(goneTexts);
    expect(lists.of(gone)).toEqual(goneTexts);
  });

  it("finds by Unknown a pool whose Machines the view did not read, and loses it once its Machine is read, while the pool keeps its version", () => {
    const memo = new StatusMemo();
    const [unread] = rowsOf([WITH_MACHINES], { held: ["Machine"] }, memo);
    const [read] = rowsOf([WITH_MACHINES], {}, memo);
    const before = rowCells(unread, infrastructureOf(WITH_MACHINES)).search;
    const after = rowCells(read, infrastructureOf(WITH_MACHINES)).search;

    expect(read.pool).toEqual(unread.pool);
    // "Unknown" is the filter of the pools of unknown health (P13): the health Unknown of a pool whose Machines were
    // not read leaves the words once they are read, and the Unknown of the Activity column, which every pool that is
    // not deleting carries, is no word of the search.
    expect(before.filter((word) => word === "Unknown")).toHaveLength(1);
    expect(before).not.toContain("Unhealthy");
    expect(after).not.toContain("Unknown");
    expect(after).toContain("Unhealthy");
  });

  it("finds by Unknown every pool of machine-pool-states but the one that is deleting, which has no health", () => {
    const found = (Object.keys(STATE_POOLS) as StatePool[]).filter((pool) =>
      rowCells(stateRow(pool), stateInfrastructure(pool)).search.includes("Unknown"),
    );

    expect(found).toEqual(["scalingUp", "autoscaled", "twoVersions", "many", "paused", "provisioning", "noMachineYet"]);
  });

  it("gives no word of state while an input of the model loads", () => {
    const row = rowOf(WITH_MACHINES, { pending: ["Machine"] });
    const cells = rowCells(row, infrastructureOf(WITH_MACHINES));

    expect(cells.pending).toBe(true);
    expect(cells.search).toEqual([
      "freelens-capi-machine-pools",
      "v1.37.0",
      "v1.37.0",
      "set by the topology of its Cluster",
    ]);
  });

  it("follows the item of the topology of its Cluster that changes while the pool keeps its version", () => {
    const before = rowOf(WITH_MACHINES);
    const after = rowOf(WITH_MACHINES, {
      change: changingCluster((cluster) =>
        withSpec(cluster, { topology: { workers: { machinePools: [{ class: "c", name: "mp-0" }] } } }),
      ),
    });

    expect(after.pool).toEqual(before.pool);
    expect(rowCells(before, infrastructureOf(WITH_MACHINES)).search).toContain("set by the topology of its Cluster");
    expect(rowCells(after, infrastructureOf(WITH_MACHINES)).search).toContain("not set by the topology");
    expect(rowCells(after, infrastructureOf(WITH_MACHINES)).search).not.toContain("set by the topology of its Cluster");
  });

  it("follows the field of P6 while the pool keeps its version: Ready Nodes: 0 finds the pool whose provider keeps no Machines alone", () => {
    const finds = (cells: ReturnType<typeof rowCells>) => cells.search.some((word) => word.includes("Ready Nodes: 0"));
    const without = rowOf(WITHOUT_MACHINES);

    expect(finds(rowCells(without, infrastructureOf(WITHOUT_MACHINES)))).toBe(true);
    expect(finds(rowCells(rowOf(WITH_MACHINES), infrastructureOf(WITH_MACHINES)))).toBe(false);
    // The same pool, once its infrastructure pool names a kind, or while its read is pending.
    expect(finds(rowCells(without, infrastructure({ infrastructureMachineKind: "DevMachine" })))).toBe(false);
    expect(finds(rowCells(without, { state: "pending" }))).toBe(false);
    expect(finds(rowCells(without, { state: "unread", why: REFUSED }))).toBe(false);
  });

  it("holds the sentence of the note in the words of a pool with no Machines, and none while the field loads", () => {
    const without = rowOf(WITHOUT_MACHINES);

    expect(rowCells(without, infrastructureOf(WITHOUT_MACHINES)).search).toContain(MACHINE_POOL_WORDS.noMachinesNoKind);
    expect(rowCells(without, { state: "pending" }).search.join(" ")).not.toContain("has no Machines");
  });
});

describe("the cells of a row", () => {
  // The pool of each of the four sets above, and the eight of the set of P12.
  const EACH = [
    ...ALL.map((state) => ({ row: rowOf(state), read: infrastructureOf(state) })),
    ...(Object.keys(STATE_POOLS) as StatePool[]).map((pool) => ({
      row: stateRow(pool),
      read: stateInfrastructure(pool),
    })),
  ];

  it("are those of each column, for each pool of the sets", () => {
    for (const { row, read } of EACH) {
      const answer = machineKindOf(read);
      const cells = rowCells(row, read);

      expect(cells.cluster).toEqual(clusterCell(row));
      expect(cells.replicas).toEqual(replicasCell(row, answer));
      expect(cells.nodes).toEqual(nodesCell(row.pool));
      expect(cells.version).toEqual(versionCell(row.pool, countersWordOf(answer)));
      expect(cells.activity).toEqual(poolActivityCell(row.status));
      expect(cells.health).toEqual(conditionCell(row, answer));
      expect(cells.status).toEqual(statusCell(row, answer));
      expect(cells.pending).toBe(false);
    }
  });

  it("say of the pool of bootstrap-content, whose bootstrap data cannot be built, that it has no Machine yet, with the reason of its deprecated Ready and never the message (SPEC-0014)", () => {
    const cells = rowCells(rowOf(BOOTSTRAP_CONTENT), infrastructureOf(BOOTSTRAP_CONTENT));
    const none = MACHINE_POOL_WORDS.noMachinesYet("DevMachine");

    expect(cells.replicas.text).toBe("0/1");
    expect(cells.replicas.counters[1]).toEqual({ label: "Current", value: "N/A, not written yet" });
    expect(cells.nodes.text).toBe("0");
    expect(cells.activity.marks.map((mark) => mark.word)).toEqual(["Provisioning", "Unknown"]);
    expect(cells.health.mark?.word).toBe("Unknown");
    expect(cells.status).toMatchObject({
      text: none,
      tooltip: [none, "Ready (deprecated): False, DataSecretGenerationFailed"],
    });
    expect(JSON.stringify(cells)).not.toContain("never-shown-");
  });

  it("show no empty cell: each text of the sets holds a value or N/A", () => {
    for (const { row, read } of EACH) {
      const cells = rowCells(row, read);

      for (const text of [cells.cluster.text, cells.replicas.text, cells.nodes.text, cells.version.text]) {
        expect(text).not.toBe("");
      }
      expect(cells.status.text).not.toBe("");
    }
  });
});

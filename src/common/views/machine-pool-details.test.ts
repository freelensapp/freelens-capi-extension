import { describe, expect, it } from "vitest";
import { MACHINE_POOL_STATES } from "../../../integration/__tests__/machine-pool-expectations";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { at } from "../../../test/status-objects";
import { resolved, treeSourceOf } from "../../../test/tree-sources";
import { buildTree, evaluateTree, indexTree } from "./cluster-tree";
import { indexContext, machinePoolRowOf, StatusMemo } from "./context";
import { infrastructurePoolReads } from "./machine-pool-cells";
import { machinePoolDetailsOf, namesShown, nodeIdentityOf, poolSubjectTarget } from "./machine-pool-details";
import { nodeDetailsOf } from "./node-details";
import { templateRows } from "./replica-sections";
import { addressOf } from "./tree-address";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData, MachinePoolObject } from "../status/index";
import type { ObjectNode } from "./cluster-tree";
import type { MachinePoolDetails, MachinePoolMachines } from "./machine-pool-details";
import type { ReferenceResult, ReferenceSection } from "./reference-sections";

// The cases of SPEC-0010, "Tests", "Unit", `machine-pool-details.test.ts`: the sections of the details of a MachinePool
// from the pools of the fixtures of SPEC-0002, `machine-pools`, whose provider keeps Machines and has made one,
// `machine-pool-without-machines`, whose provider keeps none, `no-status`, and the eight of `machine-pool-states` (P12);
// and from copies of them for the states that no fixture holds, which each case writes.
// The same reads give the details of the page and of the panel, and those of the node of the pool in the tree.

interface Writable {
  apiVersion: string;
  kind: string;
  metadata: {
    name: string;
    namespace?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    deletionTimestamp?: string;
    ownerReferences?: { apiVersion: string; kind: string; name: string; controller?: boolean }[];
  };
  spec: any;
  status?: any;
}

const WITH_MACHINES = "machine-pools";
const WITHOUT_MACHINES = "machine-pool-without-machines";
const NO_STATUS = "no-status";

const MACHINE = "cluster.x-k8s.io/Machine";
const CLUSTER = "cluster.x-k8s.io/Cluster";
const POOL_KIND = "infrastructure.cluster.x-k8s.io/DevMachinePool";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };

// The objects of a set, changed by the case, which writes into a copy.
function setOf(state: string, change: (objects: Writable[], pool: Writable) => void = () => undefined): Writable[] {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];

  change(objects, named(objects, "MachinePool"));
  return objects;
}

function named(objects: readonly Writable[], kind: string, name?: string): Writable {
  const found = objects.find((object) => object.kind === kind && (name === undefined || object.metadata.name === name));

  if (found === undefined) throw new Error(`No ${kind} ${name ?? ""} in the set`);
  return found;
}

// The set of P12 with one of its eight pools, by what it is, before the others: the pool that the details below read.
function stateOf(pool: keyof typeof MACHINE_POOL_STATES.pools): Writable[] {
  const objects = structuredClone(fixtureSet(MACHINE_POOL_STATES.state)) as unknown as Writable[];
  const found = named(objects, "MachinePool", MACHINE_POOL_STATES.pools[pool]);

  return [found, ...objects.filter((object) => object !== found)];
}

// The Machines that the pool of a set controls.
function machinesOf(objects: readonly Writable[]): Writable[] {
  return objects.filter(
    (object) =>
      object.kind === "Machine" && object.metadata.ownerReferences?.some(({ kind }) => kind === "MachinePool"),
  );
}

// The infrastructure pool of a set, as the page reads it: its provider keeps Machines when it names their kind.
function infrastructureOf(objects: readonly Writable[]): Writable {
  return named(objects, "DevMachinePool");
}

// The reads that a case gives, with the Deployments of the providers read and none not available, so that no part of
// the status model says that it did not read them.
function readsOf(objects: readonly Writable[], options: TreeSourceOptions): ReturnType<typeof treeSourceOf> {
  return treeSourceOf(objects as unknown as KubeObjectData[], { providers: READ_NO_DEPLOYMENT, ...options });
}

// The details of the pool of a set on the page and in the panel, from the reads that the case gives.
function onPage(objects: readonly Writable[], options: TreeSourceOptions = {}): MachinePoolDetails {
  const source = readsOf(objects, options);
  const index = indexContext({ ...source.objects, clusters: source.clusters });
  const kinds = source.objects.tree?.providers;
  const memo = new StatusMemo();
  const pool = named(objects, "MachinePool") as unknown as MachinePoolObject;

  return machinePoolDetailsOf({
    index,
    row: machinePoolRowOf(index, pool, CAPTURE, memo),
    now: CAPTURE,
    memo,
    kinds,
    infrastructure: infrastructurePoolReads(source.objects.reads, kinds ?? new Map())(pool),
  });
}

// The details of the node of the same pool in the tree of its Cluster, whose results of the nodes the case may change.
function inTree(
  objects: readonly Writable[],
  options: TreeSourceOptions = {},
  change: (node: string, result: ReferenceResult | undefined) => ReferenceResult | undefined = (_node, result) =>
    result,
): MachinePoolDetails {
  const source = readsOf(objects, options);
  const index = indexTree(source.clusters, source.objects);
  const cluster = named(objects, "Cluster").metadata;
  const outcome = buildTree(index, cluster.namespace ?? "", cluster.name);

  if (outcome.state !== "found") throw new Error(`No tree of ${cluster.name}: ${outcome.state}`);

  const memo = new StatusMemo();
  const statuses = evaluateTree(outcome.tree, index, CAPTURE, memo);
  const id = addressOf("cluster.x-k8s.io", "MachinePool", named(objects, "MachinePool").metadata.name);
  const node = outcome.tree.nodes.get(id) as ObjectNode;
  const status = statuses.get(id);

  if (status === undefined) throw new Error("The pool has no status in the tree");

  const { machinePool } = nodeDetailsOf(outcome.tree, node, {
    status,
    conditions: memo.conditions(node.object, status.context, status.key),
    context: source.objects,
    statusOf: (each) => statuses.get(each),
  });

  if (machinePool === undefined) throw new Error("The node of the pool has no MachinePool");
  return machinePoolDetailsOf({
    index: index.context,
    row: machinePool.row,
    now: CAPTURE,
    memo,
    kinds: source.objects.tree?.providers,
    infrastructure: machinePool.infrastructure,
    statusOf: (each) => change(each, machinePool.statusOf(each)),
  });
}

function countersOf({ replicas }: MachinePoolDetails): string[] {
  return replicas.counters.map(({ label, text, pending }) => `${label}: ${text}${pending ? " (spinner)" : ""}`);
}

function tooltipsOf({ replicas }: MachinePoolDetails): Record<string, readonly string[]> {
  return Object.fromEntries(replicas.counters.map(({ label, tooltip }) => [label, tooltip]));
}

// The four cases of P4, each as a change of the infrastructure pool of a set or of its read, with the word of the
// counters in each.
const NOT_FOUND = "No such object is in the namespace of the Cluster.";
const KIND_REFUSED = `Not read. Its kind could not be read in the namespace of the Cluster. ${FORBIDDEN.message}`;
const WRONG_TYPE = "The field status.infrastructureMachineKind holds a value of the wrong type, read as unknown.";

const CASES: readonly {
  readonly name: string;
  readonly change?: (objects: Writable[]) => void;
  readonly options?: TreeSourceOptions;
  readonly word: "Machines" | "replicas" | "pending";
  // Why the view does not know the field.
  readonly why?: string;
}[] = [
  {
    name: "a kind named",
    change: (objects) => {
      infrastructureOf(objects).status = { infrastructureMachineKind: "DevMachine" };
    },
    word: "Machines",
  },
  {
    name: "no kind",
    change: (objects) => {
      infrastructureOf(objects).status = { replicas: 1 };
    },
    word: "replicas",
  },
  {
    name: "the infrastructure pool refused",
    options: { failures: { [POOL_KIND]: [FORBIDDEN] } },
    word: "replicas",
    why: KIND_REFUSED,
  },
  {
    name: "the infrastructure pool not found",
    change: (objects) => {
      objects.splice(objects.indexOf(infrastructureOf(objects)), 1);
    },
    word: "replicas",
    why: `Not read. ${NOT_FOUND}`,
  },
  {
    name: "a field of a type that is not text",
    change: (objects) => {
      infrastructureOf(objects).status = { infrastructureMachineKind: 7 };
    },
    word: "replicas",
    why: WRONG_TYPE,
  },
  { name: "the read pending", options: { pending: [POOL_KIND] }, word: "pending" },
];

function caseOf(
  state: string,
  { change, options }: (typeof CASES)[number],
  more: (objects: Writable[], pool: Writable) => void = () => undefined,
): MachinePoolDetails {
  return onPage(
    setOf(state, (objects, pool) => {
      change?.(objects);
      more(objects, pool);
    }),
    options,
  );
}

function deleting(_objects: Writable[], pool: Writable): void {
  pool.metadata.deletionTimestamp = at(-60);
}

function asked(replicas: number): (objects: Writable[], pool: Writable) => void {
  return (_objects, pool) => {
    pool.spec.replicas = replicas;
  };
}

describe("Place (The details, 3; P1)", () => {
  it("holds the row Topology of a pool that a topology owns, by the label of its name", () => {
    expect(onPage(setOf(WITH_MACHINES)).place.topology).toEqual({
      text: "mp-0, managed by the topology of its Cluster",
      tooltip: undefined,
    });
  });

  it("says that no topology manages a pool without the label of one, also with the label of a name", () => {
    expect(onPage(setOf(NO_STATUS)).place.topology.text).toBe("Not managed by a topology");
    expect(
      onPage(
        setOf(WITH_MACHINES, (_objects, pool) => {
          pool.metadata.labels = { "topology.cluster.x-k8s.io/pool-name": "mp-0" };
        }),
      ).place.topology.text,
    ).toBe("Not managed by a topology");
  });

  it("holds the Cluster of the pool, and what the cluster answered when its kind is held back", () => {
    const name = "freelens-capi-machine-pools";

    expect(onPage(setOf(WITH_MACHINES)).place.cluster).toMatchObject({
      namespace: name,
      name,
      messages: [],
      permission: undefined,
    });
    expect(onPage(setOf(WITH_MACHINES), { failures: { [CLUSTER]: [FORBIDDEN] } }).place.cluster).toEqual({
      namespace: name,
      name,
      read: "held",
      messages: [FORBIDDEN.message],
      permission: "get, list and watch on clusters of cluster.x-k8s.io",
    });
  });
});

describe("Replicas (The details, 4; P4)", () => {
  const COUNTS = [
    "The replicas that this MachinePool is asked.",
    "The count that its infrastructure pool reports.",
  ] as const;

  it("counts Machines where the infrastructure pool names a kind, each counter with what the project counts in it", () => {
    const details = onPage(setOf(WITH_MACHINES));

    expect(countersOf(details)).toEqual([
      "Desired: 1 Machine",
      "Current: 1 Machine",
      "Ready: 0 Machines",
      "Available: 0 Machines",
      "Up to date: 1 Machine",
    ]);
    expect(tooltipsOf(details)).toEqual({
      Desired: [COUNTS[0]],
      Current: [COUNTS[1]],
      Ready: ["The Machines of this MachinePool whose Ready is True."],
      Available: ["The Machines of this MachinePool whose Available is True."],
      "Up to date": [
        "The Machines of this MachinePool whose UpToDate is True, which is every Machine that is not deleting.",
      ],
    });
  });

  it("counts replicas where it names none, and says what each counter copies", () => {
    const details = onPage(setOf(WITHOUT_MACHINES));
    const copies = (counter: string) =>
      `Its provider keeps no Machines for this MachinePool: ${counter} copies Current, whatever the readiness of the Nodes.`;

    expect(countersOf(details)).toEqual([
      "Desired: 1 replica",
      "Current: 1 replica",
      "Ready: 1 replica",
      "Available: 1 replica",
      "Up to date: 1 replica",
    ]);
    expect(tooltipsOf(details)).toEqual({
      Desired: [COUNTS[0]],
      Current: [COUNTS[1]],
      Ready: [copies("Ready")],
      Available: [copies("Available")],
      "Up to date": ["Its provider keeps no Machines for this MachinePool: Up to date copies Desired."],
    });
  });

  it.each(CASES.filter(({ why }) => why !== undefined))(
    "counts replicas, with why the view does not know what they count and nothing of what they copy: $name",
    (given) => {
      const details = caseOf(WITH_MACHINES, given);
      const lines = [given.why, "The infrastructure pool tells what these counters count."];

      expect(countersOf(details)[1]).toBe("Current: 1 replica");
      expect(tooltipsOf(details)).toEqual({
        Desired: [COUNTS[0], ...lines],
        Current: lines,
        Ready: lines,
        Available: lines,
        "Up to date": lines,
      });
      expect(JSON.stringify(details.replicas.counters)).not.toMatch(/cop(y|ies)/);
    },
  );

  it("shows the numbers with the spinner in the place of the word and of the tooltip while the read is pending, never Not read.", () => {
    const details = onPage(setOf(WITH_MACHINES), { pending: [POOL_KIND] });

    expect(countersOf(details)).toEqual([
      "Desired: 1 (spinner)",
      "Current: 1 (spinner)",
      "Ready: 0 (spinner)",
      "Available: 0 (spinner)",
      "Up to date: 1 (spinner)",
    ]);
    expect(details.replicas.counters.every(({ tooltip }) => tooltip.length === 0)).toBe(true);
    expect(JSON.stringify([details.replicas, details.machines, details.status])).not.toMatch(/Not read/);
  });

  it.each(CASES)(
    "gives a pool at 0 replicas with no Machine, and one with no status, the word of the same case: $name",
    (given) => {
      const word = given.word === "pending" ? " (spinner)" : ` ${given.word}`;
      const idle = caseOf(WITHOUT_MACHINES, given, (_objects, pool) => {
        pool.spec.replicas = 0;
        pool.status = { ...pool.status, replicas: 0, readyReplicas: 0, availableReplicas: 0, upToDateReplicas: 0 };
      });
      const unwritten = caseOf(NO_STATUS, given, asked(3));

      expect(countersOf(idle)).toEqual([
        `Desired: 0${word}`,
        `Current: 0${word}`,
        `Ready: 0${word}`,
        `Available: 0${word}`,
        `Up to date: 0${word}`,
      ]);
      expect(countersOf(unwritten)).toEqual([
        `Desired: 3${word}`,
        "Current: N/A, not written yet",
        "Ready: N/A, not written yet",
        "Available: N/A, not written yet",
        "Up to date: N/A, not written yet",
      ]);
    },
  );

  it("says that the numbers of a deleting pool are those of the start of its deletion, and nothing of another", () => {
    const { replicas, status, place } = onPage(stateOf("deleting"));

    expect(status.health).toMatchObject({ mark: undefined, none: "deleting" });
    expect(replicas.counters.map(({ text }) => text)).toEqual([
      "2 replicas",
      "2 replicas",
      "2 replicas",
      "2 replicas",
      "2 replicas",
    ]);
    // Its labels name a topology whose Cluster has no such item any more.
    expect(place.topology.text).toBe("removed, managed by the topology of its Cluster");
    expect(replicas.setBy.text).toBe("no entry of the topology found");
    expect(replicas.asItWas).toBe(
      "This MachinePool is deleting: its counters, its versions and its Nodes are as they were when the deletion started.",
    );
    expect(onPage(setOf(WITH_MACHINES)).replicas.asItWas).toBeUndefined();
  });

  it("holds who sets the replicas (P7), with the Cluster as its target, and the ready Nodes of P16", () => {
    const { replicas } = onPage(setOf(WITHOUT_MACHINES));

    expect(replicas.setBy.answers).toEqual([
      { text: "set by the topology of its Cluster", tooltip: [], target: "cluster" },
    ]);
    expect(replicas.readyNodes).toMatchObject({ text: "Ready Nodes: 0 of 1", label: "deprecated" });
    expect(onPage(setOf(WITH_MACHINES)).replicas.readyNodes).toBeUndefined();
  });

  it.each([
    ["scalingUp", "set by the topology of its Cluster", undefined],
    ["twoVersions", "not set by the topology", undefined],
    ["deleting", "no entry of the topology found", undefined],
    ["autoscaled", "set outside Cluster API: external-autoscaler", "Autoscaler bounds: 2 to 6"],
    ["paused", undefined, undefined],
  ] as const)("says who sets the replicas of the pool %s of machine-pool-states", (pool, text, bounds) => {
    const { setBy } = onPage(stateOf(pool)).replicas;

    expect(setBy.text).toBe(text);
    expect(setBy.bounds?.text).toBe(bounds);
  });
});

describe("Status (The details, 2; P4, P15)", () => {
  // The deprecated conditions of a pool, as `<type> <reason>`, and the lines of the message of each.
  const deprecatedOf = ({ status }: MachinePoolDetails) =>
    (status.deprecatedConditions ?? []).map(({ condition }) => `${condition.type} ${condition.reason ?? "N/A"}`);
  // Writes the deprecated conditions of a pool.
  const deprecate = (conditions: readonly Record<string, unknown>[]) => (_objects: Writable[], pool: Writable) => {
    pool.status.deprecated.v1beta1.conditions = conditions;
  };
  const condition = (type: string, status: string, more: Record<string, unknown> = {}) => ({
    type,
    status,
    lastTransitionTime: at(-60),
    ...more,
  });
  const refused = condition("InfrastructureReady", "False", {
    reason: "ScalingFailed",
    severity: "Error",
    message: "* instance a:\n  * quota exceeded",
  });

  it("rests on the available of the desired in the word of P4", () => {
    expect(onPage(setOf(WITH_MACHINES)).status.restsOn).toEqual({ text: "0 of 1 Machines available", tooltip: [] });
    expect(onPage(setOf(WITHOUT_MACHINES, asked(0))).status.restsOn.text).toBe("1 of 0 replicas available");
    // A pool with Machines whose field the view does not know.
    expect(onPage(setOf(WITH_MACHINES), { failures: { [POOL_KIND]: [FORBIDDEN] } }).status.restsOn.text).toBe(
      "0 of 1 replicas available",
    );
  });

  it("rests on it with the spinner between its words while the read is pending", () => {
    expect(onPage(setOf(WITH_MACHINES), { pending: [POOL_KIND] }).status.restsOn).toEqual({
      text: "0 of 1 available",
      tooltip: [],
      pending: { before: "0 of 1", after: "available" },
    });
  });

  const READY = "Ready (deprecated): False, WaitingForReplicasReady";

  it.each([
    [
      "no kind",
      [
        "This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.",
      ],
    ],
    [
      "a kind named",
      ["This MachinePool has no Machines yet: its provider keeps Machines for it, as DevMachine, and has made none."],
    ],
    ["the infrastructure pool refused", ["This MachinePool has no Machines.", KIND_REFUSED]],
    ["a field of a type that is not text", ["This MachinePool has no Machines.", WRONG_TYPE]],
  ])(
    "notes a pool with no Machine in the sentence of its case, with the deprecated Ready after it: %s",
    (name, words) => {
      const given = CASES.find((each) => each.name === name);

      if (given === undefined) throw new Error(`No case ${name}`);

      const { status } = caseOf(WITHOUT_MACHINES, given);

      expect(status.notes.slice(0, words.length + 1)).toEqual([...words, READY]);
      expect(status.notePending).toBeUndefined();
      expect(status.health.mark?.word).toBe("Unknown");
      expect(status.restsOn.text).toBe(words[0]);
    },
  );

  it("waits with the spinner in the place of that sentence while the read is pending, and keeps the deprecated Ready", () => {
    const { status } = onPage(setOf(WITHOUT_MACHINES), { pending: [POOL_KIND] });

    expect(status.notePending).toBe(true);
    expect(status.notes[0]).toBe(READY);
    expect(status.notes.join(" ")).not.toMatch(/has no Machines/);
    expect(status.restsOn).toMatchObject({ text: "", pending: { before: "", after: "" } });
  });

  it("says why a pool never reads Idle, in the tooltip of its Unknown", () => {
    expect(onPage(setOf(WITH_MACHINES)).status.otherActivities).toEqual([
      expect.objectContaining({
        word: "Unknown",
        why: "A MachinePool writes neither RollingOut nor Remediating, so whether it rolls out or remediates cannot be read.",
      }),
    ]);
  });

  it("shows none of the three deprecated conditions that Ready sums while they are True, and none with no block", () => {
    const quiet = [
      condition("Ready", "True"),
      condition("BootstrapReady", "True"),
      condition("InfrastructureReady", "True"),
      condition("ReplicasReady", "True"),
    ];

    expect(onPage(setOf(WITH_MACHINES, deprecate(quiet))).status.deprecatedConditions).toBeUndefined();
    expect(
      onPage(
        setOf(WITH_MACHINES, (_objects, pool) => {
          delete pool.status.deprecated;
        }),
      ).status.deprecatedConditions,
    ).toBeUndefined();
    expect(onPage(setOf(NO_STATUS)).status.deprecatedConditions).toBeUndefined();
  });

  it("shows each that is False, in one order, with its message nested, and never Ready or another", () => {
    const details = onPage(
      setOf(
        WITH_MACHINES,
        deprecate([
          condition("Other", "False", { reason: "Third" }),
          condition("ReplicasReady", "False", { reason: "WaitingForReplicasReady" }),
          refused,
          condition("BootstrapReady", "Unknown", { reason: "Later" }),
          condition("Ready", "False", { reason: "ScalingFailed" }),
        ]),
      ),
    );

    expect(deprecatedOf(details)).toEqual([
      "InfrastructureReady ScalingFailed",
      "ReplicasReady WaitingForReplicasReady",
    ]);

    const [line] = details.status.deprecatedConditions?.[0]?.lines ?? [];

    expect(line?.text).toBe("instance a:");
    expect(line?.children.map(({ text }) => text)).toEqual(["quota exceeded"]);
  });

  it("shows the InfrastructureReady that mirrors an infrastructure pool that is not ready, beside a deprecated Ready that is True", () => {
    const { status, bootstrap, infrastructure } = onPage(stateOf("provisioning"));

    expect(
      status.deprecatedConditions?.map(({ condition: each, lines }) => [
        each.type,
        each.reason,
        lines.map(({ text }) => text),
      ]),
    ).toEqual([["InfrastructureReady", "NotReady", ["Waiting for the instances of the pool"]]]);
    expect(status.notes).toContain("Ready (deprecated): True, N/A");
    expect(status.issues).toEqual([]);
    expect(bootstrap?.reference).toBeUndefined();
    expect(infrastructure?.flag.answer).toMatchObject({ answer: "No" });
  });

  it("shows them on a pool with Machines, which has no deprecated Ready among its notes, and on one with none", () => {
    const withMachines = onPage(setOf(WITH_MACHINES));
    const without = onPage(setOf(WITHOUT_MACHINES));

    expect(deprecatedOf(withMachines)).toEqual(["ReplicasReady WaitingForReplicasReady"]);
    expect(withMachines.status.notes.join(" ")).not.toMatch(/deprecated/);
    expect(deprecatedOf(without)).toEqual(["ReplicasReady WaitingForReplicasReady"]);
    expect(without.status.notes).toContain(READY);
  });

  it("says why a pool whose Machines are all Ready and too few is Unhealthy, with no issue: its InfrastructureReady", () => {
    const { status } = onPage(
      setOf(WITH_MACHINES, (objects, pool) => {
        pool.spec.replicas = 3;
        pool.status.deprecated.v1beta1.conditions = [refused];
        for (const machine of machinesOf(objects)) {
          for (const each of machine.status.conditions) {
            if (each.type === "Ready" || each.type === "Available") each.status = "True";
          }
        }
      }),
    );

    expect(status.health.mark?.word).toBe("Unhealthy");
    expect(status.issues).toEqual([]);
    expect(status.deprecatedConditions?.map(({ condition: each }) => each.type)).toEqual(["InfrastructureReady"]);
  });
});

describe("what the way to a Node compares (SPEC-0023, The proof)", () => {
  const identityIn = (change: (objects: Writable[], pool: Writable) => void, name: string) => {
    const objects = setOf(WITH_MACHINES, change);
    const source = readsOf(objects, {});
    const index = indexContext({ ...source.objects, clusters: source.clusters });
    const pool = named(objects, "MachinePool") as unknown as MachinePoolObject;

    return nodeIdentityOf(machinePoolRowOf(index, pool, CAPTURE, new StatusMemo()), name);
  };
  const change = (objects: Writable[], pool: Writable) => {
    pool.status.nodeRefs = [{ name: "worker-b", uid: "uid-b" }, {}, { name: "worker-a", uid: "uid-a" }];
    Object.assign(named(objects, "Cluster").metadata, { uid: "uid-of-the-cluster" });
  };

  it("is the address of the pool, its Cluster with the uid, and the Node of that name alone", () => {
    const [pool] = setOf(WITH_MACHINES).filter((object) => object.kind === "MachinePool");
    const { namespace, name } = pool.metadata;

    expect(identityIn(change, "worker-a")).toEqual({
      kind: "MachinePool",
      namespace,
      name,
      cluster: { namespace, name: pool.spec.clusterName, uid: "uid-of-the-cluster" },
      node: "worker-a",
      nodeUid: "uid-a",
    });
    expect(identityIn(change, "worker-c")).toBeUndefined();
  });

  it("has no uid of a Cluster that the view did not read", () => {
    const identity = identityIn((objects, pool) => {
      change(objects, pool);
      objects.splice(objects.indexOf(named(objects, "Cluster")), 1);
    }, "worker-a");

    expect(Object.keys(identity?.cluster ?? {})).toEqual(["namespace", "name"]);
  });
});

describe("Nodes (The details, 5; P8)", () => {
  const nodesOf = (change: (objects: Writable[], pool: Writable) => void) => onPage(setOf(WITH_MACHINES, change)).nodes;
  const emptied = (pool: Writable, providerIds: readonly string[]) => {
    pool.status.nodeRefs = [];
    pool.spec.providerIDList = providerIds;
  };

  it("holds the names in the order of the status, and one with no name, which counts", () => {
    const { nodes } = onPage(
      setOf(WITH_MACHINES, (_objects, pool) => {
        pool.status.nodeRefs = [{ name: "worker-b" }, {}, { name: "worker-a" }];
      }),
    );

    expect(nodes).toEqual({ names: ["worker-b", undefined, "worker-a"], none: undefined });
    expect(onPage(setOf(WITH_MACHINES)).nodes.names).toEqual(["freelens-capi-machine-pools-worker-bpnyd0"]);
    // The 30 of a pool of the fixtures, which nothing sorts, and its provider IDs in the order of its spec.
    const many = stateOf("many");
    const details = onPage(many);

    expect(details.nodes.names).toHaveLength(30);
    expect(details.nodes.names).toEqual(many[0].status.nodeRefs.map(({ name }: { name: string }) => name));
    expect(details.nodes.names).not.toEqual([...details.nodes.names].sort());
    expect(details.providerIds).toEqual({ ids: many[0].spec.providerIDList, nodes: 30 });
    expect(namesShown(details.nodes.names.length, 0)).toEqual({ shown: 20, more: 10 });
  });

  it("says that none was written before the deletion of a deleting pool, first of the four", () => {
    expect(
      nodesOf((objects, pool) => {
        emptied(pool, []);
        pool.spec.replicas = 0;
        deleting(objects, pool);
      }),
    ).toEqual({ names: [], none: "No Node references: none was written before the deletion started." });
  });

  it("says that the pool is asked 0 replicas, whatever its provider IDs", () => {
    expect(
      nodesOf((_objects, pool) => {
        emptied(pool, ["a"]);
        pool.spec.replicas = 0;
      }).none,
    ).toBe("No Node references: this MachinePool is asked 0 replicas.");
  });

  it("says that it lists no provider ID, also for a pool with no status", () => {
    const words = "No Node references yet. This MachinePool lists no provider ID.";

    expect(onPage(stateOf("provisioning")).nodes.none).toBe(words);
    expect(onPage(setOf(NO_STATUS)).nodes.none).toBe(words);
  });

  it("says that none of its provider IDs has a Node reference, with their number", () => {
    expect(nodesOf((_objects, pool) => emptied(pool, ["a", "b", "c"])).none).toBe(
      "No Node references yet. None of its 3 provider IDs has a Node reference.",
    );
  });

  it("shows 20 names, then up to 500 more at each press, and what the next press adds", () => {
    expect(namesShown(1, 0)).toEqual({ shown: 1, more: 0 });
    expect(namesShown(20, 0)).toEqual({ shown: 20, more: 0 });
    expect(namesShown(21, 0)).toEqual({ shown: 20, more: 1 });
    expect(namesShown(600, 0)).toEqual({ shown: 20, more: 500 });
    expect(namesShown(600, 1)).toEqual({ shown: 520, more: 80 });
    expect(namesShown(600, 2)).toEqual({ shown: 600, more: 0 });
  });
});

describe("Provider IDs (The details, 11; P8)", () => {
  it("holds the list as written and the number of the Node references beside it, with nothing of their difference", () => {
    const { providerIds } = onPage(
      setOf(WITH_MACHINES, (_objects, pool) => {
        pool.spec.providerIDList = ["docker:////b", "docker:////a"];
      }),
    );

    expect(providerIds).toEqual({ ids: ["docker:////b", "docker:////a"], nodes: 1 });
  });

  it("is left out for a pool with neither, and shows its 0 beside the Nodes of one with references alone", () => {
    expect(onPage(setOf(NO_STATUS)).providerIds).toBeUndefined();
    expect(
      onPage(
        setOf(WITH_MACHINES, (_objects, pool) => {
          pool.spec.providerIDList = [];
        }),
      ).providerIds,
    ).toEqual({ ids: [], nodes: 1 });
  });
});

describe("Machines (The details, 6; P9)", () => {
  const COUNTED =
    "The Machines that this MachinePool controls, by their owner references. A Machine that carries the labels of the pool and has no controller is in the counters of the controller, and not in this count.";
  // Adds copies of the Machine of the pool, each changed by the case.
  const add = (objects: Writable[], ...changes: ((machine: Writable) => void)[]) => {
    const [first] = machinesOf(objects);

    changes.forEach((change, index) => {
      const copy = structuredClone(first);

      copy.metadata.name = `copy-${index}`;
      change(copy);
      objects.push(copy);
    });
  };
  // The conditions of a Machine that say it works when they are True, those that the fixture holds as False among them.
  const POSITIVE = ["Available", "Ready", "UpToDate", "BootstrapConfigReady", "InfrastructureReady"];
  const health = (machine: Writable, status: "True" | "False") => {
    for (const each of machine.status.conditions) {
      if ([...POSITIVE, "NodeHealthy", "NodeReady"].includes(each.type)) each.status = "True";
      if (each.type === "Ready" || each.type === "Available") each.status = status;
    }
  };

  it("counts them by their health, worst first, with the kind that the provider keeps", () => {
    const objects = setOf(WITH_MACHINES, (all) => {
      health(machinesOf(all)[0], "True");
      add(
        all,
        (machine) => health(machine, "True"),
        (machine) => health(machine, "False"),
      );
    });

    expect(onPage(objects).machines).toEqual({
      state: "counted",
      total: 3,
      counts: "3 Machines: 1 Unhealthy, 2 Healthy",
      tooltip: COUNTED,
      keptAs: "kept by its provider as DevMachine",
    });
    // The nodes of the tree give the same counts.
    expect(inTree(objects).machines).toEqual(onPage(objects).machines);
  });

  it("counts them in the tree by the results of their nodes, whatever the rows of their page would say of them (P1)", () => {
    const objects = setOf(WITH_MACHINES, (all) => add(all, () => undefined));
    const [first] = machinesOf(objects).map(({ metadata }) => addressOf("cluster.x-k8s.io", "Machine", metadata.name));
    const counts = (change: (result: ReferenceResult) => ReferenceResult) => {
      const { machines } = inTree(objects, {}, (node, result) =>
        node === first && result !== undefined ? change(result) : result,
      );

      return machines.state === "counted" ? machines.counts : machines.state;
    };

    expect(counts((result) => result)).toBe("2 Machines: 2 Unhealthy");
    expect(
      counts((result) => ({
        ...result,
        status: { ...result.status, health: { health: "Healthy", restsOn: { form: "none" }, issues: [] } },
      })),
    ).toBe("2 Machines: 1 Unhealthy, 1 Healthy");
    // A node that waits for an input of the model: the spinner in the place of the counts.
    expect(counts((result) => ({ ...result, pending: true }))).toBeUndefined();
  });

  it("counts one Machine alone in the singular, and names no kind where the infrastructure pool names none", () => {
    const { machines } = onPage(
      setOf(WITH_MACHINES, (objects) => {
        delete infrastructureOf(objects).status.infrastructureMachineKind;
      }),
    );

    expect(machines).toMatchObject({ state: "counted", total: 1, keptAs: undefined });
    expect(machines.state === "counted" ? machines.counts : "").toMatch(/^1 Machine: 1 /);
  });

  it("shows the spinner in the place of the counts while a Machine waits for an input, and keeps their number", () => {
    const { machines } = onPage(setOf(WITH_MACHINES), { pending: ["cluster.x-k8s.io/MachineHealthCheck"] });

    expect(machines).toMatchObject({ state: "counted", total: 1, counts: undefined });
  });

  const noneOf = (details: MachinePoolDetails): Extract<MachinePoolMachines, { state: "none" }> => {
    if (details.machines.state !== "none") throw new Error(`The Machines are ${details.machines.state}`);
    return details.machines;
  };
  const COPY = "Its ready and available counters copy the count of its provider, whatever the readiness of its Nodes.";

  it("says that it is not known whether the provider keeps any while its infrastructure pool has no status, and that the field is not written yet", () => {
    const details = onPage(setOf(NO_STATUS));

    expect(noneOf(details)).toEqual({
      state: "none",
      sentence: "None found. Whether its provider keeps Machines is not known.",
      tooltip: [],
      why: "The field status.infrastructureMachineKind is not written yet.",
    });
    expect(details.replicas.readyNodes).toBeUndefined();
  });

  it("says that the provider keeps none, with what follows for its counters and its health", () => {
    expect(noneOf(onPage(setOf(WITHOUT_MACHINES)))).toEqual({
      state: "none",
      sentence: "None: its provider keeps no Machines for this pool.",
      tooltip: [
        COPY,
        "While the pool is asked replicas, the status model cannot read its health from Machines, and says Unknown.",
      ],
      why: undefined,
    });
  });

  it("says nothing of an Unknown health for such a pool at 0 replicas, which is Healthy", () => {
    const details = onPage(setOf(WITHOUT_MACHINES, asked(0)));

    expect(details.status.health.mark?.word).toBe("Healthy");
    expect(noneOf(details).tooltip).toEqual([COPY]);
  });

  it("says that there is none yet where the provider keeps Machines, with what its counters read then", () => {
    const details = onPage(stateOf("noMachineYet"));

    expect(countersOf(details)).toEqual([
      "Desired: 2 Machines",
      "Current: 2 Machines",
      "Ready: 0 Machines",
      "Available: 0 Machines",
      "Up to date: 0 Machines",
    ]);
    expect(noneOf(details)).toEqual({
      state: "none",
      sentence: "None yet: its provider keeps Machines for this pool, as DevMachine.",
      tooltip: [
        "Its Ready, its Available and its Up to date count its Machines, none yet, and read 0 whatever its Current, which is the count of its provider.",
      ],
      why: undefined,
    });
  });

  it.each(CASES.filter(({ why }) => why !== undefined))(
    "says that it is not known whether the provider keeps Machines, with why: $name",
    (given) => {
      expect(noneOf(caseOf(WITHOUT_MACHINES, given))).toEqual({
        state: "none",
        sentence: "None found. Whether its provider keeps Machines is not known.",
        tooltip: [],
        why: given.why,
      });
    },
  );

  it.each(CASES)(
    "awaits none for a pool that is deleting, whose counters nothing writes any more, so it never says None yet and has no tooltip: $name",
    (given) => {
      const { machines } = caseOf(WITHOUT_MACHINES, given, deleting);

      if (given.word === "pending") {
        expect(machines).toEqual({ state: "pending" });
        return;
      }
      expect(machines).toEqual({
        state: "none",
        // That its provider keeps none is the reason whatever the pool does.
        sentence:
          given.name === "no kind"
            ? "None: its provider keeps no Machines for this pool."
            : "None: this MachinePool is deleting.",
        tooltip: [],
        why: undefined,
      });
    },
  );

  it("awaits none for a pool that is asked 0 replicas where the provider keeps Machines, and says that it is deleting first", () => {
    const [named_, , refused] = CASES;

    expect(noneOf(caseOf(WITHOUT_MACHINES, named_, asked(0)))).toEqual({
      state: "none",
      sentence: "None: this MachinePool is asked 0 replicas.",
      tooltip: [],
      why: undefined,
    });
    expect(
      noneOf(
        caseOf(WITHOUT_MACHINES, named_, (objects, pool) => {
          asked(0)(objects, pool);
          deleting(objects, pool);
        }),
      ).sentence,
    ).toBe("None: this MachinePool is deleting.");
    // The third sentence stays, with why, where the view does not know whether the provider keeps Machines.
    expect(noneOf(caseOf(WITHOUT_MACHINES, refused, asked(0)))).toMatchObject({
      sentence: "None found. Whether its provider keeps Machines is not known.",
      why: refused.why,
    });
  });

  it("shows the spinner in the place of the sentence while the field is pending, and while the Machines load", () => {
    expect(onPage(setOf(WITHOUT_MACHINES), { pending: [POOL_KIND] }).machines).toEqual({ state: "pending" });
    expect(onPage(setOf(WITH_MACHINES), { pending: [MACHINE] }).machines).toEqual({ state: "pending" });
  });

  it("says that the Machines are not read, with the message and the permission, never that there is none", () => {
    expect(onPage(setOf(WITH_MACHINES), { failures: { [MACHINE]: [FORBIDDEN] } }).machines).toEqual({
      state: "not-read",
      why: "Not read. Its kind could not be read in the namespace of the Cluster.",
      messages: [FORBIDDEN.message],
      permission: "get, list and watch on machines of cluster.x-k8s.io",
    });
    expect(onPage(setOf(WITH_MACHINES), { filter: ["other"], namespaces: ["other"] }).machines).toEqual({
      state: "not-read",
      why: "Not read. The Machines of this namespace are not read: it is not selected in the namespace filter.",
      messages: [],
      permission: undefined,
    });
  });

  it("leaves out a Machine with the label of the pool and another controller, and one with no controller at all", () => {
    const objects = setOf(WITH_MACHINES, (all, pool) => {
      add(
        all,
        (machine) => {
          const [owner] = machine.metadata.ownerReferences ?? [];

          owner.name = "another-pool";
        },
        (machine) => {
          machine.metadata.ownerReferences = [];
        },
      );
      // The controller counts the one with no controller, by its labels.
      pool.status.upToDateReplicas = 2;
    });
    const details = onPage(objects);

    expect(details.machines).toMatchObject({ state: "counted", total: 1 });
    expect(countersOf(details).at(-1)).toBe("Up to date: 2 Machines");
  });

  it("finds the Machines of a pool of a long name by their owner, whose label holds a hash", () => {
    const long = `pool-${"x".repeat(80)}`;
    const objects = setOf(WITH_MACHINES, (all, pool) => {
      pool.metadata.name = long;
      for (const machine of machinesOf(all)) {
        machine.metadata.labels = { ...machine.metadata.labels, "cluster.x-k8s.io/pool-name": "a1b2c3" };
        for (const owner of machine.metadata.ownerReferences ?? []) owner.name = long;
      }
    });

    expect(onPage(objects).machines).toMatchObject({ state: "counted", total: 1 });
  });
});

describe("Versions (The details, 7; P5)", () => {
  const versionsOf = (wanted: string | undefined, reported: readonly (readonly [string, number])[]) => {
    const { versions } = onPage(
      setOf(WITH_MACHINES, (_objects, pool) => {
        pool.spec.template.spec.version = wanted;
        pool.status.versions = reported.map(([version, replicas]) => ({ version, replicas }));
      }),
    );

    return [versions.wanted.text, ...versions.reported.map(({ text }) => text)];
  };

  it("hold the one wanted and each reported with its count, in the order of the status, as written", () => {
    expect(versionsOf("v1.37.0", [["v1.37.0", 1]])).toEqual(["v1.37.0", "v1.37.0: 1 Machine"]);
    expect(versionsOf("v1.37.0", [["v1.36.0", 2]])).toEqual(["v1.37.0", "v1.36.0: 2 Machines"]);
    expect(onPage(stateOf("twoVersions")).versions).toMatchObject({
      wanted: { text: "v1.37.0" },
      reported: [{ text: "v1.36.4: 1 replica" }, { text: "v1.37.0: 1 replica" }],
    });
    expect(
      versionsOf("v1.37.0", [
        ["v1.37.0", 1],
        ["v1.35.1", 2],
        ["v1.36.0", 3],
      ]),
    ).toEqual(["v1.37.0", "v1.37.0: 1 Machine", "v1.35.1: 2 Machines", "v1.36.0: 3 Machines"]);
    expect(versionsOf("v1.37.0", [["v1.37.0+build.1", 1]])).toEqual(["v1.37.0", "v1.37.0+build.1: 1 Machine"]);
  });

  it("count them in the word of P4, with the spinner in its place while its read is pending", () => {
    expect(onPage(setOf(WITHOUT_MACHINES)).versions.reported).toEqual([{ text: "v1.37.0: 1 replica", pending: false }]);
    expect(onPage(setOf(WITH_MACHINES), { pending: [POOL_KIND] }).versions.reported).toEqual([
      { text: "v1.37.0: 1", pending: true },
    ]);
  });

  it("read N/A with why for none wanted, and say that none is written yet for none reported", () => {
    expect(versionsOf(undefined, [])).toEqual(["N/A"]);
    expect(onPage(setOf(NO_STATUS)).versions).toEqual({
      wanted: { text: "v1.37.0", tooltip: undefined },
      reported: [],
      noneWhy: "not written yet",
    });
  });

  it("say why none is reported with the reasons of the list: no status, no replica, or a count with no version", () => {
    const whyOf = (state: string, replicas: number | undefined) =>
      onPage(
        setOf(state, (_objects, pool) => {
          pool.status.replicas = replicas;
          pool.status.versions = undefined;
        }),
      ).versions.noneWhy;

    expect(whyOf(WITH_MACHINES, undefined)).toBe("not written yet");
    expect(whyOf(WITH_MACHINES, 0)).toBe("no Machine reports a version");
    expect(whyOf(WITHOUT_MACHINES, 0)).toBe("no replica reports a version");
    expect(whyOf(WITHOUT_MACHINES, 2)).toBe("status.versions is not written");
  });
});

// What a section says of the object of its reference.
function objectOf(section: ReferenceSection | undefined): NonNullable<ReferenceSection["reference"]> {
  if (section?.reference === undefined) throw new Error("The section holds no reference");
  return section.reference;
}

describe("Bootstrap (The details, 8; P11, P15)", () => {
  const CONFIG = "freelens-capi-machine-pools-mp-0-p8zd8";
  const NODE = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${CONFIG}`;
  const EXAMPLE = "bootstrap.cluster.x-k8s.io/ExampleConfig";
  // A bootstrap config of a provider in the place of that of the project, with an issue whose message is nested.
  const example = (objects: Writable[], pool: Writable) => {
    pool.spec.template.spec.bootstrap.configRef = {
      apiGroup: "bootstrap.cluster.x-k8s.io",
      kind: "ExampleConfig",
      name: "example",
    };
    objects.push({
      apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
      kind: "ExampleConfig",
      metadata: { name: "example", namespace: pool.metadata.namespace },
      spec: {},
      status: {
        conditions: [
          { type: "Ready", status: "False", reason: "TemplateFailed", lastTransitionTime: at(-60) },
          {
            type: "FilesRendered",
            status: "False",
            reason: "TemplateFailed",
            message: "* file a:\n  * not rendered",
            lastTransitionTime: at(-60),
          },
        ],
      },
    });
  };

  it("names the KubeadmConfig of a pool as its node in the tree, with no result on the page, where it is not read", () => {
    const { bootstrap } = onPage(setOf(WITH_MACHINES));

    expect(bootstrap).toEqual({
      reference: {
        form: "node",
        kind: "KubeadmConfig",
        name: CONFIG,
        group: "bootstrap.cluster.x-k8s.io",
        node: NODE,
        cluster: { state: "known" },
      },
      dataSecretName: CONFIG,
      flag: { label: "Data Secret created", answer: { answer: "Yes", since: undefined }, tooltip: undefined },
    });
  });

  it("gives it the result of its node in the tree, with its issues and their message nested", () => {
    const objects = setOf(WITH_MACHINES, (all) => {
      const { conditions } = named(all, "KubeadmConfig", CONFIG).status;

      Object.assign(conditions[0], { status: "False", reason: "NotReady" });
      // The model counts as an issue of this kind a condition of a third party, which its Ready does not merge.
      conditions.push({
        type: "ExampleChecked",
        status: "False",
        reason: "Refused",
        message: "* file a:\n  * not signed",
        lastTransitionTime: at(-60),
      });
    });
    const { result } = objectOf(inTree(objects).bootstrap);
    const issues = result?.status.health.health === "none" ? [] : (result?.status.health.issues ?? []);

    expect(result?.status.health.health).toBe("Unhealthy");
    expect(result?.pending).toBe(false);
    expect(issues).toHaveLength(1);
    expect(JSON.stringify(issues)).toMatch(/not signed/);
    expect(objectOf(inTree(setOf(WITH_MACHINES)).bootstrap).result?.status.health).toMatchObject({
      health: "Healthy",
      issues: [],
    });
  });

  it("shows it as text while the view does not know the Cluster: pending, refused with the message and the permission, not found", () => {
    const opens = "It opens in the tree of its Cluster, which the view does not know.";
    const clusterOf = (details: MachinePoolDetails) => {
      const reference = objectOf(details.bootstrap);

      return reference.form === "node" ? reference.cluster : undefined;
    };

    expect(clusterOf(onPage(setOf(WITH_MACHINES), { pending: [CLUSTER] }))).toEqual({ state: "pending" });
    expect(clusterOf(onPage(setOf(WITH_MACHINES), { failures: { [CLUSTER]: [FORBIDDEN] } }))).toEqual({
      state: "unknown",
      why: expect.stringContaining(opens),
      messages: [FORBIDDEN.message],
      permission: "get, list and watch on clusters of cluster.x-k8s.io",
    });
    expect(
      clusterOf(
        onPage(
          setOf(WITH_MACHINES, (_objects, pool) => {
            pool.spec.clusterName = "gone";
          }),
        ),
      ),
    ).toEqual({
      state: "unknown",
      why: `${opens} No Cluster named gone in the namespace freelens-capi-machine-pools, which was read.`,
      messages: [],
      permission: undefined,
    });
  });

  it("gives a config of a provider that the view read the result of the model, with its issues and their message nested", () => {
    const reference = objectOf(onPage(setOf(WITH_MACHINES, example)).bootstrap);
    const health = reference.result?.status.health;

    expect(reference).toMatchObject({ form: "object", kind: "ExampleConfig", read: { state: "found" } });
    expect(health?.health).toBe("Unhealthy");
    expect(health?.health === "none" ? [] : (health?.issues ?? [])).toHaveLength(1);
    expect(JSON.stringify(health)).toMatch(/not rendered/);
    expect(reference.result?.pending).toBe(false);
  });

  it("gives one that it did not read no result, with why, the message and the permission", () => {
    const refused = objectOf(onPage(setOf(WITH_MACHINES, example), { failures: { [EXAMPLE]: [FORBIDDEN] } }).bootstrap);
    const loading = objectOf(onPage(setOf(WITH_MACHINES, example), { pending: [EXAMPLE] }).bootstrap);

    expect(refused).toEqual({
      form: "object",
      kind: "ExampleConfig",
      name: "example",
      group: "bootstrap.cluster.x-k8s.io",
      selfLink: undefined,
      read: { state: "unread", reason: "kind-not-read", failures: [FORBIDDEN] },
      permission: "get, list and watch on exampleconfigs of bootstrap.cluster.x-k8s.io",
    });
    expect(loading).toMatchObject({ read: { state: "pending" } });
    expect(loading.result).toBeUndefined();
  });

  it("waits for the inputs of that result, and names no result of an object of another role", () => {
    const pending = onPage(setOf(WITH_MACHINES, example), { pending: ["cluster.x-k8s.io/MachineHealthCheck"] });

    expect(objectOf(pending.bootstrap).result?.pending).toBe(true);
    // The Machines, which the model takes for a bootstrap config and not for an infrastructure pool.
    const loading = onPage(setOf(WITH_MACHINES, example), { pending: [MACHINE] });

    expect(objectOf(loading.bootstrap).result?.pending).toBe(true);
    expect(objectOf(loading.infrastructure).result?.pending).toBe(false);
  });

  it("says in the place of the reference that the user gave the bootstrap data, in a Secret that the view does not read", () => {
    const secret = "freelens-capi-pool-states-provisioning-user-data";
    const { bootstrap } = onPage(stateOf("provisioning"));

    expect(bootstrap).toEqual({
      reference: undefined,
      noReference: `No bootstrap config: its bootstrap data are in the Secret ${secret}, which the view does not read.`,
      dataSecretName: secret,
      flag: { label: "Data Secret created", answer: { answer: "Yes", since: undefined }, tooltip: undefined },
    });
    expect(
      onPage(
        setOf(WITH_MACHINES, (_objects, pool) => {
          pool.spec.template.spec.bootstrap = {};
        }),
      ).bootstrap,
    ).toBeUndefined();
  });

  it("answers the flag with Yes, No for false and for unset, and Unknown with why for a pool with no status", () => {
    const flagOf = (initialization: unknown) =>
      onPage(
        setOf(WITH_MACHINES, (_objects, pool) => {
          pool.status.initialization = initialization;
        }),
      ).bootstrap?.flag;

    expect(flagOf({ bootstrapDataSecretCreated: true })?.answer.answer).toBe("Yes");
    expect(flagOf({ bootstrapDataSecretCreated: false })).toMatchObject({
      answer: { answer: "No" },
      tooltip: undefined,
    });
    expect(flagOf(undefined)?.answer.answer).toBe("No");
    expect(onPage(setOf(NO_STATUS)).bootstrap?.flag).toMatchObject({
      answer: { answer: "Unknown" },
      tooltip: "This MachinePool has no status yet.",
    });
  });
});

describe("Infrastructure (The details, 9; P15)", () => {
  const NAME = "freelens-capi-machine-pools-mp-0-j85p6";
  const failing = (objects: Writable[]) => {
    const [ready, replicas] = infrastructureOf(objects).status.conditions;

    Object.assign(ready, { status: "False", reason: "NotReady" });
    Object.assign(replicas, { status: "False", reason: "Quota", message: "* zone a:\n  * quota exceeded" });
  };

  it("holds the infrastructure pool that the view read, with the result of the model for its role", () => {
    const { infrastructure } = onPage(setOf(WITH_MACHINES));
    const reference = objectOf(infrastructure);

    expect(reference).toMatchObject({ form: "object", kind: "DevMachinePool", name: NAME, read: { state: "found" } });
    expect(reference.result?.status.health).toMatchObject({ health: "Healthy", issues: [] });
    // Its field ready says that it is provisioned, which the model reads for this role alone.
    expect(reference.result?.status.activities).toMatchObject({ state: "read", activities: [], idle: true });
    expect(infrastructure?.flag).toEqual({
      label: "Provisioned",
      answer: { answer: "Yes", since: undefined },
      tooltip: undefined,
    });
  });

  it("gives the issue of an infrastructure pool that is not ready yet, which provisions, as its node in the tree does", () => {
    const objects = stateOf("provisioning");
    const page = objectOf(onPage(objects).infrastructure).result?.status;

    expect(page?.health).toMatchObject({
      health: "Unhealthy",
      issues: [{ condition: { type: "ReplicasReady", message: "Waiting for the instances of the pool" } }],
    });
    expect(page?.activities).toMatchObject({ activities: [{ name: "Provisioning" }] });
    expect(objectOf(inTree(objects).infrastructure).result?.status).toEqual(page);
  });

  it("gives its issues, with their message nested, as its node in the tree does", () => {
    const objects = setOf(WITH_MACHINES, failing);
    const page = objectOf(onPage(objects).infrastructure).result?.status;
    const tree = objectOf(inTree(objects).infrastructure).result?.status;

    expect(page?.health).toMatchObject({ health: "Unhealthy", issues: [{ condition: { type: "ReplicasReady" } }] });
    expect(JSON.stringify(page?.health)).toMatch(/quota exceeded/);
    expect(tree?.health).toEqual(page?.health);
    expect(tree?.activities).toEqual(page?.activities);
  });

  it("is text with why, and has no result, when the view did not read it", () => {
    const refused = objectOf(onPage(setOf(WITH_MACHINES), { failures: { [POOL_KIND]: [FORBIDDEN] } }).infrastructure);
    const definition = objectOf(
      onPage(setOf(WITH_MACHINES), {
        resolutions: {
          [POOL_KIND]: {
            state: "unresolved",
            reference: resolved(POOL_KIND).reference,
            reason: "definition-refused",
            failure: FORBIDDEN,
          },
        },
      }).infrastructure,
    );

    expect(refused).toMatchObject({
      read: { state: "unread", reason: "kind-not-read" },
      permission: "get, list and watch on devmachinepools of infrastructure.cluster.x-k8s.io",
    });
    expect(refused.result).toBeUndefined();
    expect(definition).toMatchObject({
      read: { state: "unread", reason: "definition-refused" },
      permission: undefined,
    });
  });

  it("says of a No that it may follow the readiness of the infrastructure pool, and names no release", () => {
    const flag = onPage(
      setOf(WITH_MACHINES, (_objects, pool) => {
        pool.status.initialization = {};
      }),
    ).infrastructure?.flag;

    expect(flag).toEqual({
      label: "Provisioned",
      answer: { answer: "No", reason: undefined },
      tooltip:
        "The flag may follow the readiness of the infrastructure pool: No can also mean that it is not ready now.",
    });
    expect(flag?.tooltip).not.toMatch(/v?\d+\.\d+/);
    expect(onPage(setOf(NO_STATUS)).infrastructure?.flag).toMatchObject({
      answer: { answer: "Unknown" },
      tooltip: "This MachinePool has no status yet.",
    });
  });
});

describe("Template (The details, 10; P2)", () => {
  const rowsOf = ({ template }: MachinePoolDetails) =>
    templateRows("MachinePool", template.fields, (milliseconds) => `${milliseconds / 1000}s`).map(
      ({ label, values }) => `${label}: ${values.map(({ text }) => text).join("; ")}`,
    );

  it("holds the fields of the template of the pool, and the failure domains of its own spec", () => {
    const details = onPage(
      setOf(WITH_MACHINES, (_objects, pool) => {
        pool.spec.failureDomains = ["zone-b", "zone-a"];
        pool.spec.template = {
          metadata: { labels: { zone: "a" }, annotations: { note: "kept" } },
          spec: {
            ...pool.spec.template.spec,
            minReadySeconds: 30,
            deletion: { nodeDrainTimeoutSeconds: 0 },
            taints: [{ key: "spot", effect: "NoSchedule", propagation: "Always" }],
          },
        };
      }),
    );

    expect(rowsOf(details)).toEqual([
      "Min ready: 30s",
      "Node drain: no limit",
      "Node deletion: not set: no limit for this MachinePool, whose webhook sets 10s when it admits it",
      "Taints: spot, effect NoSchedule, propagation Always",
      "Labels: zone=a",
      "Annotations: note=kept",
    ]);
    expect(details.template.failureDomains).toEqual(["zone-b", "zone-a"]);
  });

  it("holds the limit of the Node deletion alone with none set, and no failure domain", () => {
    const details = onPage(setOf(NO_STATUS));

    expect(rowsOf(details)).toEqual(["Node deletion: limit 10s"]);
    expect(details.template.failureDomains).toEqual([]);
  });
});

describe("Conditions (The details, 12)", () => {
  it("are those of the model, with their weights, and none for a pool with no status", () => {
    const { conditions } = onPage(setOf(WITH_MACHINES));

    expect(conditions?.map(({ condition }) => condition.type)).toEqual(["MachinesUpToDate", "Paused"]);
    expect(onPage(setOf(NO_STATUS)).conditions).toBeUndefined();
  });
});

describe("a name in a message, on the page of the MachinePools and in the panel (P14)", () => {
  it("is the MachinePool that the view read in the namespace of the pool, under its kind alone and in the plural, and text otherwise", () => {
    const pools = [WITH_MACHINES, WITHOUT_MACHINES].map((state) => named(setOf(state), "MachinePool"));
    const [{ name, namespace = "" }, elsewhere] = pools.map(({ metadata }) => metadata);
    const targetOf = (kind: string, subject: string) =>
      poolSubjectTarget(pools as unknown as KubeObjectData[], namespace, kind, subject);

    for (const kind of ["MachinePool", "MachinePools"]) {
      expect(targetOf(kind, name), kind).toEqual({ form: "machine-pool", namespace, name });
      // A pool that the view did not read, and one that it read in another namespace.
      expect(targetOf(kind, "absent"), kind).toEqual({ form: "text" });
      expect(targetOf(kind, elsewhere.name), kind).toEqual({ form: "text" });
    }
    // The name of a pool under another kind, that of its infrastructure pool among them.
    for (const kind of ["Machine", "MachineSets", "DevMachinePool"]) {
      expect(targetOf(kind, name), kind).toEqual({ form: "text" });
    }
  });
});

describe("the details of the node of a pool in the tree (P1)", () => {
  it.each([WITH_MACHINES, WITHOUT_MACHINES, NO_STATUS])(
    "read as those of the page, but for the bootstrap config, which the tree alone reads: %s",
    (state) => {
      const page = onPage(setOf(state));
      const tree = inTree(setOf(state));

      expect({ ...tree, bootstrap: undefined }).toEqual({ ...page, bootstrap: undefined });
      expect(objectOf(page.bootstrap).result).toBeUndefined();
      expect(objectOf(tree.bootstrap).result).toBeDefined();
    },
  );

  it.each(Object.keys(MACHINE_POOL_STATES.pools) as (keyof typeof MACHINE_POOL_STATES.pools)[])(
    "read as those of the page for the pool %s of machine-pool-states",
    (pool) => {
      const page = onPage(stateOf(pool));

      expect({ ...inTree(stateOf(pool)), bootstrap: undefined }).toEqual({ ...page, bootstrap: undefined });
    },
  );

  it.each(CASES)("read alike in each case of the infrastructure pool, with why it is not known: $name", (given) => {
    for (const state of [WITH_MACHINES, WITHOUT_MACHINES]) {
      const objects = setOf(state, (all) => given.change?.(all));
      const page = onPage(objects, given.options);

      expect({ ...inTree(objects, given.options), bootstrap: undefined }).toEqual({ ...page, bootstrap: undefined });
      expect(countersOf(page)[0]).toMatch(
        given.word === "pending" ? /1 \(spinner\)$/ : new RegExp(`1 ${given.word.replace(/s$/, "")}$`),
      );
    }
  });
});

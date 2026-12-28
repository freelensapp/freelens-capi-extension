import { describe, expect, it, vi } from "vitest";
import { arrivalLineOf, searchFor, targetOf, tooltipOf } from "./node-search";

import type { KubeObjectData } from "../status/index";
import type { NodeFacts, NodeIdentity } from "./node-identity";
import type { AskCluster, CatalogCluster, DoorLine, OtherClusterAnswer, SearchFrom, SearchInput } from "./node-search";

// The cases of SPEC-0023, "Tests", U2: each step of "The search" from each side, with every request in its order, and
// every row of the tables of "Where the control is" and of "What the line says", written here by hand.

const MANAGEMENT = "cluster-api/management";
const UID = "cluster-api/uid";

const MACHINE: NodeIdentity = {
  kind: "Machine",
  namespace: "team-a",
  name: "md-0-9vq4d",
  cluster: { namespace: "team-a", name: "blue", uid: "uid-of-blue" },
  node: "worker-0",
  providerID: "docker:////worker-0",
  machineID: "m",
};
const POOL: NodeIdentity = {
  kind: "MachinePool",
  namespace: "team-a",
  name: "pool-0",
  cluster: { namespace: "team-a", name: "blue", uid: "uid-of-blue" },
  node: "worker-0",
  nodeUid: "uid-of-worker-0",
};
const NODE: NodeFacts = {
  name: "worker-0",
  uid: "uid-of-worker-0",
  providerID: "docker:////worker-0",
  machineID: "m",
  clusterName: "blue",
  clusterNamespace: "team-a",
  machine: "md-0-9vq4d",
  ownerKind: "MachineSet",
  ownerName: "md-0",
};
const POOL_NODE: NodeFacts = {
  name: "worker-0",
  uid: "uid-of-worker-0",
  clusterName: "blue",
  clusterNamespace: "team-a",
  ownerKind: "MachinePool",
  ownerName: "pool-0",
};

const FROM_MACHINE: SearchFrom = { side: "owner", identity: MACHINE };
const FROM_POOL: SearchFrom = { side: "owner", identity: POOL };
const FROM_NODE: SearchFrom = { side: "node", node: NODE };
const FROM_POOL_NODE: SearchFrom = { side: "node", node: POOL_NODE };

const THE_NODE = { kind: "Node", name: "worker-0" };
const THE_MACHINE = { kind: "Machine", namespace: "team-a", name: "md-0-9vq4d" };
const THE_POOL = { kind: "MachinePool", namespace: "team-a", name: "pool-0" };

const cluster = (id: string, status = "connected", labels: Record<string, string> = {}): CatalogCluster => ({
  id,
  name: `the-${id}`,
  status,
  labels,
});

const nodeObject = (machineID = "m", uid = "uid-of-worker-0"): OtherClusterAnswer => ({
  state: "object",
  object: {
    apiVersion: "v1",
    kind: "Node",
    metadata: { name: "worker-0", uid },
    spec: { providerID: "docker:////worker-0" },
    status: { nodeInfo: { machineID } },
  } as KubeObjectData,
});

// The Machine that the Node claims; a case gives the uid, or what makes it another.
const machineObject = (uid?: string, providerID = "docker:////worker-0", node = "worker-0"): OtherClusterAnswer => ({
  state: "object",
  object: {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: { namespace: "team-a", name: "md-0-9vq4d", uid },
    spec: { clusterName: "blue", providerID },
    status: node === "" ? {} : { nodeRef: { name: node }, nodeInfo: { machineID: "m" } },
  } as KubeObjectData,
});

const poolObject = (nodeUid = "uid-of-worker-0", node = "worker-0"): OtherClusterAnswer => ({
  state: "object",
  object: {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "MachinePool",
    metadata: { namespace: "team-a", name: "pool-0", uid: "uid-of-the-pool" },
    spec: { clusterName: "blue" },
    status: { nodeRefs: [{ name: node, uid: nodeUid }] },
  } as KubeObjectData,
});

const NONE: OtherClusterAnswer = { state: "none" };
const REFUSED: OtherClusterAnswer = { state: "refused", words: 'nodes "worker-0" is forbidden' };
const UNNAMED: OtherClusterAnswer = { state: "unnamed" };
const LATE: OtherClusterAnswer = { state: "late" };

type Answers = Readonly<Record<string, OtherClusterAnswer | Promise<OtherClusterAnswer>>>;

// A search with the answer of each cluster by its id: what it ends with, each request as `<cluster>` and target in the
// order in which they left, and each line of "Looking". A cluster that must not be asked has no answer here.
async function run(from: SearchFrom, clusters: readonly CatalogCluster[], answers: Answers, here = "here") {
  const looking: DoorLine[] = [];
  const ask = vi.fn<AskCluster>((id) => {
    const answer = answers[id];

    if (answer === undefined) throw new Error(`${id} was asked`);
    return Promise.resolve(answer);
  });
  const end = await searchFor({ from, here, clusters }, ask, new AbortController().signal, (line) => {
    looking.push(line);
  });

  return { end, asked: ask.mock.calls.map(([id]) => id), targets: ask.mock.calls.map(([, target]) => target), looking };
}

const linesOf = (end: { lines?: readonly DoorLine[] }) => end.lines;

const later = (answer: OtherClusterAnswer, milliseconds: number) =>
  new Promise<OtherClusterAnswer>((resolve) => setTimeout(() => resolve(answer), milliseconds));

const never = new Promise<OtherClusterAnswer>(() => undefined);

const ADVICE_NODE = [
  "Connect the workload cluster ",
  { cluster: { namespace: "team-a", name: "blue" } },
  ", or add it to Freelens, then try again.",
];
const ADVICE_OWNER = ["Connect the cluster that manages it, then try again."];

const HERE = cluster("here");

describe("targetOf (P9)", () => {
  it("asks for the Node of a Machine and of a MachinePool", () => {
    expect(targetOf(FROM_MACHINE)).toStrictEqual(THE_NODE);
    expect(targetOf(FROM_POOL)).toStrictEqual(THE_NODE);
  });

  it("asks for what a Node claims: its Machine, or its MachinePool when it names no Machine", () => {
    expect(targetOf(FROM_NODE)).toStrictEqual(THE_MACHINE);
    expect(targetOf(FROM_POOL_NODE)).toStrictEqual(THE_POOL);
    expect(targetOf({ side: "node", node: { ...POOL_NODE, machine: "worker-0" } })).toStrictEqual({
      kind: "Machine",
      namespace: "team-a",
      name: "worker-0",
    });
  });

  it("asks for nothing when a Node names neither, or no namespace", () => {
    const { machine: _machine, ...noMachine } = NODE;
    const { clusterNamespace: _namespace, ...noNamespace } = NODE;

    expect(targetOf({ side: "node", node: noMachine })).toBeUndefined();
    expect(targetOf({ side: "node", node: noNamespace })).toBeUndefined();
  });

  it.each(["../../secrets/x", "../x", "a".repeat(254), ""])("asks for nothing with a name that is %j", (name) => {
    expect(targetOf({ side: "owner", identity: { ...POOL, node: name } })).toBeUndefined();
    expect(targetOf({ side: "node", node: { ...NODE, machine: name } })).toBeUndefined();
    expect(targetOf({ side: "node", node: { ...NODE, clusterNamespace: name } })).toBeUndefined();
    expect(targetOf({ side: "node", node: { ...POOL_NODE, ownerName: name } })).toBeUndefined();
    // A claim of a Machine that is no name does not fall back to the MachinePool.
    expect(targetOf({ side: "node", node: { ...POOL_NODE, machine: name } })).toBeUndefined();
  });

  it("sends nothing in a search for such a name", async () => {
    const { end, asked, looking } = await run({ side: "owner", identity: { ...POOL, node: "../x" } }, [HERE], {});

    expect(end).toStrictEqual({ state: "nothing", lines: [] });
    expect([asked, looking]).toStrictEqual([[], []]);
  });
});

describe("tooltipOf (P4)", () => {
  const LOOKS = "Looks for this Node in the connected clusters of Freelens, and opens it there.";
  const tooltip = (from: SearchFrom, ...clusters: CatalogCluster[]) => tooltipOf({ from, here: "here", clusters });
  const blue = (status?: string) => cluster("blue", status, { [UID]: "uid-of-blue" });

  it("names the entry of the Cluster, connected or not", () => {
    expect(tooltip(FROM_MACHINE, HERE, blue())).toBe("Opens this Node in the-blue.");
    expect(tooltip(FROM_POOL, HERE, blue())).toBe("Opens this Node in the-blue.");
    for (const status of ["disconnected", "connecting"]) {
      expect(tooltip(FROM_MACHINE, HERE, blue(status))).toBe(
        "Opens this Node in the-blue, which is not connected yet.",
      );
    }
  });

  it("says that it looks when no label names the Cluster, or its uid is not known", () => {
    const { uid: _uid, ...noUid } = MACHINE.cluster;

    expect(tooltip(FROM_MACHINE, HERE, cluster("other"))).toBe(LOOKS);
    expect(tooltip(FROM_MACHINE, HERE, cluster("old", "connected", { [UID]: "uid-of-an-earlier-blue" }))).toBe(LOOKS);
    expect(tooltip({ side: "owner", identity: { ...MACHINE, cluster: noUid } }, HERE, blue())).toBe(LOOKS);
  });

  it("names the management cluster of the label, from a Node, connected or not", () => {
    const here = cluster("here", "connected", { [MANAGEMENT]: "mgmt" });

    expect(tooltip(FROM_NODE, here, cluster("mgmt"))).toBe(
      "Opens this Machine in the-mgmt, or looks for it in the other connected clusters when it is not there.",
    );
    expect(tooltip(FROM_POOL_NODE, here, cluster("mgmt"))).toBe(
      "Opens this MachinePool in the-mgmt, or looks for it in the other connected clusters when it is not there.",
    );
    expect(tooltip(FROM_NODE, here, cluster("mgmt", "disconnected"))).toBe(
      "the-mgmt manages this Cluster and is not connected.",
    );
  });

  it("says that it looks, from a Node, with no label or with one that is not in the catalog", () => {
    const words = (of: string) => `Looks for this ${of} in the connected clusters of Freelens, and opens it there.`;

    expect(tooltip(FROM_NODE, HERE, cluster("mgmt"))).toBe(words("Machine"));
    expect(tooltip(FROM_POOL_NODE, HERE, cluster("mgmt"))).toBe(words("MachinePool"));
    expect(tooltip(FROM_NODE, cluster("here", "connected", { [MANAGEMENT]: "gone" }), cluster("mgmt"))).toBe(
      words("Machine"),
    );
    expect(tooltip(FROM_NODE, cluster("mgmt"))).toBe(words("Machine"));
  });
});

describe("the search from a Machine or a MachinePool, step 1", () => {
  const blue = (id: string, status?: string, management = "elsewhere") =>
    cluster(id, status, { [UID]: "uid-of-blue", [MANAGEMENT]: management });

  it.each([
    ["Machine", FROM_MACHINE],
    ["MachinePool", FROM_POOL],
  ])("asks the entry of the Cluster of a %s alone, and opens it", async (_kind, from) => {
    const named = blue("blue");
    const { end, asked, targets, looking } = await run(from, [HERE, cluster("other"), named], { blue: nodeObject() });

    expect(end).toStrictEqual({ state: "opens", cluster: named, target: THE_NODE });
    expect(asked).toEqual(["blue"]);
    expect(targets).toStrictEqual([THE_NODE]);
    expect(looking).toEqual([["Looking for this Node in the-blue."]]);
  });

  it.each([
    ["has no such Node", NONE, "the-blue has no Node worker-0 now."],
    [
      "has another",
      nodeObject("another"),
      "the-blue has a Node worker-0, but not the one of this Machine: its machine ID differs.",
    ],
    ["refuses", REFUSED, 'the-blue could not say: nodes "worker-0" is forbidden'],
    ["gives an error with no name", UNNAMED, "the-blue could not say: it gave an error that Freelens does not name."],
    ["does not answer", LATE, "the-blue did not answer in 10 seconds."],
  ])("ends there when it %s, with one line alone", async (_what, answer, line) => {
    const { end, asked } = await run(FROM_MACHINE, [HERE, cluster("other"), blue("blue")], { blue: answer });

    expect(end).toStrictEqual({ state: "nothing", lines: [[line]] });
    expect(asked).toEqual(["blue"]);
  });

  it.each(["disconnected", "connecting"])(
    "asks nobody when it is %s, and says what connects it (P6)",
    async (status) => {
      const named = blue("blue", status);
      const { end, asked, looking } = await run(FROM_MACHINE, [HERE, cluster("other"), named], {});

      expect(end).toStrictEqual({
        state: "to-connect",
        cluster: named,
        target: THE_NODE,
        prove: MACHINE,
        lines: [
          [
            "the-blue is not connected. Freelens connects it, then opens the Node. Nothing is changed in either cluster.",
          ],
        ],
      });
      expect([asked, looking]).toStrictEqual([[], []]);
    },
  );

  it("takes, of several entries of one uid, a connected one, then that of this management cluster, then by name", async () => {
    const chosen = async (...clusters: CatalogCluster[]) => {
      const answers = Object.fromEntries(clusters.map(({ id }) => [id, nodeObject()]));
      const { end, asked } = await run(FROM_MACHINE, [HERE, ...clusters], answers);

      if (end.state !== "opens" && end.state !== "to-connect") throw new Error(end.state);
      expect(asked).toEqual(end.state === "opens" ? [end.cluster.id] : []);
      return `${end.state} ${end.cluster.id}`;
    };

    expect(await chosen(blue("a", "disconnected", "here"), blue("b"))).toBe("opens b");
    expect(await chosen(blue("a"), blue("b", "connected", "here"))).toBe("opens b");
    expect(await chosen(blue("b"), blue("a"))).toBe("opens a");
    expect(await chosen(blue("a", "disconnected"), blue("b", "disconnected", "here"))).toBe("to-connect b");
    expect(await chosen(blue("b", "disconnected"), blue("a", "disconnected"))).toBe("to-connect a");
  });

  it("does not take the entry of an earlier Cluster of the same name, nor any when the uid is not known", async () => {
    const old = cluster("old", "disconnected", { [UID]: "uid-of-an-earlier-blue", "cluster-api/cluster": "blue" });
    const { uid: _uid, ...noUid } = MACHINE.cluster;

    expect((await run(FROM_MACHINE, [HERE, old], { here: NONE })).asked).toEqual(["here"]);
    expect(
      (
        await run({ side: "owner", identity: { ...MACHINE, cluster: noUid } }, [HERE, blue("blue", "disconnected")], {
          here: NONE,
        })
      ).asked,
    ).toEqual(["here"]);
  });
});

describe("the search from a Machine or a MachinePool, steps 2 and 3", () => {
  it("opens its own Node in this cluster, and asks no other (scenario 7)", async () => {
    const { end, asked, looking } = await run(FROM_MACHINE, [cluster("a"), HERE], { here: nodeObject() });

    expect(end).toStrictEqual({ state: "opens", cluster: HERE, target: THE_NODE });
    expect(asked).toEqual(["here"]);
    expect(looking).toEqual([["Looking for this Node in the-here."]]);
  });

  it("asks every other connected cluster after this one, and none that is not connected", async () => {
    const [a, b] = [cluster("a"), cluster("b")];
    const clusters = [a, HERE, cluster("off", "disconnected"), b, cluster("soon", "connecting")];
    const { end, asked, targets, looking } = await run(FROM_MACHINE, clusters, {
      here: NONE,
      a: nodeObject("another"),
      b: nodeObject(),
    });

    expect(end).toStrictEqual({ state: "opens", cluster: b, target: THE_NODE });
    expect(asked).toEqual(["here", "a", "b"]);
    expect(targets).toStrictEqual([THE_NODE, THE_NODE, THE_NODE]);
    expect(looking).toEqual([
      ["Looking for this Node in the-here."],
      ["Looking for this Node in 2 connected clusters."],
    ]);
  });

  it("names the one cluster of step 3 when it is alone", async () => {
    const { looking } = await run(FROM_MACHINE, [HERE, cluster("a")], { here: NONE, a: NONE });

    expect(looking).toEqual([["Looking for this Node in the-here."], ["Looking for this Node in the-a."]]);
  });

  it("does not wait for the others once one has the proof, and drops them", async () => {
    const signals: AbortSignal[] = [];
    const ask: AskCluster = (id, _target, signal) => {
      if (id !== "here") signals.push(signal);
      return id === "a" ? never : Promise.resolve(id === "b" ? nodeObject() : NONE);
    };
    const input: SearchInput = { from: FROM_MACHINE, here: "here", clusters: [HERE, cluster("a"), cluster("b")] };
    const outer = new AbortController();

    expect(await searchFor(input, ask, outer.signal, () => undefined)).toMatchObject({
      state: "opens",
      cluster: { id: "b" },
    });
    expect(signals.map((signal) => signal.aborted)).toEqual([true, true]);
    expect(outer.signal.aborted).toBe(false);
  });

  it("opens the first that proves it, not the first of the catalog, and never offers two", async () => {
    const clusters = [HERE, cluster("a"), cluster("b")];
    const slow = await run(FROM_MACHINE, clusters, { here: NONE, a: later(nodeObject(), 20), b: nodeObject() });
    const both = await run(FROM_POOL, clusters, { here: NONE, a: nodeObject(), b: nodeObject() });

    expect(slow.end).toMatchObject({ state: "opens", cluster: { id: "b" } });
    expect(both.end).toMatchObject({ state: "opens", cluster: { id: "a" } });
  });

  it("goes on when this cluster is not in the catalog", async () => {
    const { end, asked } = await run(FROM_MACHINE, [cluster("a")], { a: nodeObject() });

    expect(end).toMatchObject({ state: "opens", cluster: { id: "a" } });
    expect(asked).toEqual(["a"]);
  });
});

describe("the lines from a Machine or a MachinePool when nothing opens (P8)", () => {
  it("says that none has it, and what to connect (scenario 6)", async () => {
    const { end } = await run(FROM_MACHINE, [HERE], { here: NONE });

    expect(end).toStrictEqual({
      state: "nothing",
      lines: [["No connected cluster of Freelens has this Node."], ADVICE_NODE],
    });
  });

  it("has the words of the server with no label (scenario 5)", async () => {
    const { end } = await run(FROM_MACHINE, [HERE, cluster("a")], { here: NONE, a: REFUSED });

    expect(end).toStrictEqual({
      state: "nothing",
      lines: [
        ["No cluster that answered has this Node."],
        ['the-a could not say: nodes "worker-0" is forbidden'],
        ADVICE_NODE,
      ],
    });
  });

  it("puts what is not the one before who gave no answer, each in the order of the catalog", async () => {
    const clusters = ["a", "b", "c", "d", "e"].map((id) => cluster(id));
    const { end } = await run(FROM_MACHINE, [...clusters, HERE], {
      a: UNNAMED,
      b: later(nodeObject("another"), 20),
      c: LATE,
      d: NONE,
      e: REFUSED,
      here: nodeObject("another"),
    });

    expect(linesOf(end as never)).toEqual([
      ["No cluster that answered has this Node."],
      ["the-b has a Node worker-0, but not the one of this Machine: its machine ID differs."],
      ["the-here has a Node worker-0, but not the one of this Machine: its machine ID differs."],
      ["the-a could not say: it gave an error that Freelens does not name."],
      ["the-c did not answer in 10 seconds."],
      ['the-e could not say: nodes "worker-0" is forbidden'],
      ADVICE_NODE,
    ]);
  });

  it("keeps the first words when each answered and one has another Node, of a MachinePool too", async () => {
    const { end } = await run(FROM_POOL, [HERE], { here: nodeObject("m", "another") });

    expect(linesOf(end as never)).toEqual([
      ["No connected cluster of Freelens has this Node."],
      ["the-here has a Node worker-0, but not the one of this MachinePool: its UID differs."],
      ADVICE_NODE,
    ]);
  });

  it("says when only the provider ID matches", async () => {
    const { machineID: _machineID, ...bare } = MACHINE as Extract<NodeIdentity, { kind: "Machine" }>;
    const { end } = await run({ side: "owner", identity: bare }, [HERE], { here: nodeObject() });

    expect(linesOf(end as never)?.[1]).toEqual([
      "the-here has a Node worker-0, but only its provider ID matches, which is not enough.",
    ]);
  });

  it("takes a read that fails with no answer as an error that has no name", async () => {
    const failing = Promise.reject(new Error("fetch failed"));
    const { end } = await run(FROM_MACHINE, [HERE], { here: failing });

    expect(linesOf(end as never)?.slice(0, 2)).toEqual([
      ["No cluster that answered has this Node."],
      ["the-here could not say: it gave an error that Freelens does not name."],
    ]);
  });
});

describe("the search from a Node", () => {
  const LABELLED = cluster("here", "connected", { [MANAGEMENT]: "mgmt" });

  it.each([
    ["Machine", FROM_NODE, THE_MACHINE, machineObject("one")],
    ["MachinePool", FROM_POOL_NODE, THE_POOL, poolObject()],
  ])("asks the management cluster of the label for the %s, and no other", async (kind, from, target, answer) => {
    const mgmt = cluster("mgmt");
    const { end, asked, targets, looking } = await run(from, [cluster("a"), LABELLED, mgmt], { mgmt: answer });

    expect(end).toStrictEqual({ state: "opens", cluster: mgmt, target });
    expect(asked).toEqual(["mgmt"]);
    expect(targets).toStrictEqual([target]);
    expect(looking).toEqual([[`Looking for this ${kind} in the-mgmt.`]]);
  });

  it("goes on when the label has no proof, asks it once, and keeps its line (P4)", async () => {
    const { end, asked, looking } = await run(FROM_NODE, [cluster("mgmt"), LABELLED, cluster("a"), cluster("b")], {
      mgmt: machineObject("one", "docker:////another"),
      here: NONE,
      a: NONE,
      b: NONE,
    });

    expect(asked).toEqual(["mgmt", "here", "a", "b"]);
    expect(looking).toEqual([
      ["Looking for this Machine in the-mgmt."],
      ["Looking for this Machine in the-here."],
      ["Looking for this Machine in 2 connected clusters."],
    ]);
    expect(end).toStrictEqual({
      state: "nothing",
      lines: [
        ["No connected cluster of Freelens has the Machine team-a/md-0-9vq4d at v1beta2."],
        ["the-mgmt has a Machine team-a/md-0-9vq4d, but not the one of this Node: its provider ID differs."],
        ADVICE_OWNER,
      ],
    });
  });

  it("asks nobody when the management cluster of the label is not connected, and says what to connect", async () => {
    for (const status of ["disconnected", "connecting"]) {
      const { end, asked, looking } = await run(FROM_NODE, [LABELLED, cluster("a"), cluster("mgmt", status)], {});

      expect(end).toStrictEqual({
        state: "nothing",
        lines: [["the-mgmt manages this Cluster and is not connected. Connect it, then try again."]],
      });
      expect([asked, looking]).toStrictEqual([[], []]);
    }
  });

  it("takes a label that is not in the catalog as no label", async () => {
    const { end, asked } = await run(FROM_NODE, [LABELLED, cluster("a")], { here: NONE, a: machineObject("one") });

    expect(end).toMatchObject({ state: "opens", cluster: { id: "a" } });
    expect(asked).toEqual(["here", "a"]);
  });

  it("asks a cluster that its own label names once", async () => {
    const itself = cluster("here", "connected", { [MANAGEMENT]: "here" });

    expect((await run(FROM_NODE, [itself, cluster("a")], { here: NONE, a: NONE })).asked).toEqual(["here", "a"]);
  });

  it("opens the copy of this cluster, though another has one too (F6)", async () => {
    const { end, asked } = await run(FROM_NODE, [cluster("a"), HERE], { here: machineObject("one") });

    expect(end).toMatchObject({ state: "opens", cluster: { id: "here" } });
    expect(asked).toEqual(["here"]);
  });

  it("waits for all, and opens the first of the catalog for proofs of one uid, though it is the slower", async () => {
    const { end } = await run(FROM_NODE, [HERE, cluster("a"), cluster("b"), cluster("c")], {
      here: NONE,
      a: LATE,
      b: later(machineObject("one"), 20),
      c: machineObject("one"),
    });

    expect(end).toMatchObject({ state: "opens", cluster: { id: "b" }, target: THE_MACHINE });
  });

  it("offers one entry for each uid, in the order of the catalog, when there is more than one (F6)", async () => {
    const [a, b, c, d] = ["a", "b", "c", "d"].map((id) => cluster(id)) as [
      CatalogCluster,
      CatalogCluster,
      CatalogCluster,
      CatalogCluster,
    ];
    const { end } = await run(FROM_NODE, [HERE, a, b, c, d], {
      here: NONE,
      a: later(machineObject("one"), 20),
      b: machineObject("two"),
      c: machineObject("one"),
      d: REFUSED,
    });

    expect(end).toStrictEqual({
      state: "several",
      found: [
        { cluster: a, target: THE_MACHINE },
        { cluster: b, target: THE_MACHINE },
      ],
      lines: [["2 clusters have a Machine that matches this Node. Open the one in:"]],
    });
  });

  it("does not take two objects with no uid as one", async () => {
    const { end } = await run(FROM_NODE, [HERE, cluster("a"), cluster("b")], {
      here: NONE,
      a: machineObject(),
      b: machineObject(),
    });

    expect(end).toMatchObject({ state: "several", found: [{ cluster: { id: "a" } }, { cluster: { id: "b" } }] });
  });

  it("says of a Machine and of a MachinePool that name no such Node that their Node differs", async () => {
    for (const answer of [machineObject("one", undefined, ""), machineObject("one", undefined, "worker-1")]) {
      expect(linesOf((await run(FROM_NODE, [HERE], { here: answer })).end as never)?.[1]).toEqual([
        "the-here has a Machine team-a/md-0-9vq4d, but not the one of this Node: its Node differs.",
      ]);
    }
    expect(linesOf((await run(FROM_POOL_NODE, [HERE], { here: poolObject("uid", "worker-1") })).end as never)).toEqual([
      ["No connected cluster of Freelens has the MachinePool team-a/pool-0 at v1beta2."],
      ["the-here has a MachinePool team-a/pool-0, but not the one of this Node: its Node differs."],
      ADVICE_OWNER,
    ]);
  });

  // The Machine that the Node names was asked for by that name, so an object of another name can come only from a wrong
  // answer; it is not the one all the same.
  it.each([
    ["system UUID", { systemUUID: "s" }, { nodeInfo: { systemUUID: "another" } }],
    ["annotation cluster-name", { clusterName: "green" }, {}],
    ["annotation machine", { machine: "md-0-other" }, {}],
    ["UID", undefined, {}],
  ])("names %s when it differs", async (field, facts, status) => {
    const object = {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Machine",
      metadata: { namespace: "team-a", name: "md-0-9vq4d", uid: "one" },
      spec: { clusterName: "blue", providerID: "docker:////worker-0" },
      status: { nodeRef: { name: "worker-0" }, ...status },
    } as KubeObjectData;
    const { end } =
      facts === undefined
        ? await run(FROM_POOL_NODE, [HERE], { here: poolObject("another") })
        : await run({ side: "node", node: { ...NODE, ...facts } }, [HERE], { here: { state: "object", object } });

    expect(JSON.stringify(linesOf(end as never)?.[1])).toContain(
      `, but not the one of this Node: its ${field} differs.`,
    );
  });

  it("has the words of one that gave no answer", async () => {
    const { end } = await run(FROM_NODE, [HERE, cluster("a")], { here: NONE, a: LATE });

    expect(end).toStrictEqual({
      state: "nothing",
      lines: [
        ["No cluster that answered has the Machine team-a/md-0-9vq4d at v1beta2."],
        ["the-a did not answer in 10 seconds."],
        ADVICE_OWNER,
      ],
    });
  });
});

describe("a search that is dropped", () => {
  const REASON = new Error("the details were closed");

  it.each([
    ["in step 1", FROM_NODE, "mgmt", 1],
    ["in step 2", FROM_MACHINE, "here", 1],
    ["in step 3", FROM_MACHINE, "a", 2],
  ])("rejects with the reason %s, sends nothing more and says nothing more", async (_step, from, silent, lines) => {
    const controller = new AbortController();
    const looking = vi.fn();
    const signals: AbortSignal[] = [];
    let answer: (answer: OtherClusterAnswer) => void = () => undefined;
    const ask = vi.fn<AskCluster>((id, _target, signal) => {
      if (id !== silent) return Promise.resolve(NONE);
      signals.push(signal);
      return new Promise((resolve) => {
        answer = resolve;
      });
    });
    const labels: Record<string, string> = from.side === "node" ? { [MANAGEMENT]: "mgmt" } : {};
    const clusters = [cluster("here", "connected", labels), cluster("mgmt"), cluster("a")];
    const end = searchFor({ from, here: "here", clusters }, ask, controller.signal, looking);
    const settled = expect(end).rejects.toBe(REASON);

    await vi.waitFor(() => expect(signals).toHaveLength(1));
    const sent = ask.mock.calls.length;

    controller.abort(REASON);
    await settled;
    expect(signals[0]?.aborted).toBe(true);

    // An answer that comes late changes nothing.
    answer(NONE);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(ask).toHaveBeenCalledTimes(sent);
    expect(looking).toHaveBeenCalledTimes(lines);
  });

  it("rejects too when it is dropped as a step begins, though nobody answers", async () => {
    const controller = new AbortController();
    const input: SearchInput = { from: FROM_MACHINE, here: "here", clusters: [HERE] };
    const end = searchFor(
      input,
      () => never,
      controller.signal,
      () => controller.abort(REASON),
    );

    await expect(end).rejects.toBe(REASON);
  });

  it("sends nothing when it is dropped before it begins", async () => {
    const ask = vi.fn<AskCluster>();
    const input: SearchInput = { from: FROM_MACHINE, here: "here", clusters: [HERE] };

    await expect(searchFor(input, ask, AbortSignal.abort(REASON), () => undefined)).rejects.toBe(REASON);
    expect(ask).not.toHaveBeenCalled();
  });
});

describe("arrivalLineOf", () => {
  const line = (answer: OtherClusterAnswer, prove: NodeIdentity = MACHINE) =>
    arrivalLineOf({ name: "the-blue" }, prove, answer);

  it("is undefined when the Node is proved", () => {
    expect(line(nodeObject())).toBeUndefined();
    expect(line(nodeObject(), POOL)).toBeUndefined();
  });

  it("has the words of the line for any other answer", () => {
    const { machineID: _machineID, ...bare } = MACHINE as Extract<NodeIdentity, { kind: "Machine" }>;

    expect(line(NONE)).toBe("the-blue has no Node worker-0 now.");
    expect(line(nodeObject("another"))).toBe(
      "the-blue has a Node worker-0, but not the one of this Machine: its machine ID differs.",
    );
    expect(line(nodeObject("m", "another"), POOL)).toBe(
      "the-blue has a Node worker-0, but not the one of this MachinePool: its UID differs.",
    );
    expect(line(nodeObject(), bare)).toBe(
      "the-blue has a Node worker-0, but only its provider ID matches, which is not enough.",
    );
    expect(line(REFUSED)).toBe('the-blue could not say: nodes "worker-0" is forbidden');
    expect(line(UNNAMED)).toBe("the-blue could not say: it gave an error that Freelens does not name.");
    expect(line(LATE)).toBe("the-blue did not answer in 10 seconds.");
  });
});

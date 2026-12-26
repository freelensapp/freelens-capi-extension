import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import {
  EXPECTED_MACHINE_POOLS,
  EXPECTED_POOL_DETAILS,
  MACHINE_POOL_STATES,
} from "../integration/__tests__/machine-pool-expectations";
import {
  modelPoolDetails,
  modelPoolRowProblems,
  modelPoolRows,
  OWN_POOL_NAMESPACE,
  ownPoolObjects,
  POOL_ROW_KINDS,
  poolDetailsProblems,
  poolRowProblems,
  poolStatusProblems,
} from "../integration/__tests__/machine-pools-checks";
import {
  MACHINE_POOL_COLUMNS,
  MACHINE_POOL_SECTIONS,
  machinePoolsAddress,
  poolSectionTestId,
} from "../integration/__tests__/machine-pools-page";
import { machinesAddress } from "../integration/__tests__/machines-page";
import { CAPTURE, fixtureSet, STATES } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ExpectedMachinePool } from "../integration/__tests__/machine-pool-expectations";
import type { ReadMachinePoolRow } from "../integration/__tests__/machine-pools-page";

// What the session of the MachinePools decides from what it reads in the frame (SPEC-0010, "Tests", "In Freelens, on the
// definitions and the fixtures"), with no app (`integration/__tests__/machine-pools-checks.ts`): a row against its
// expectation, the rows that the model and the cells give the objects read back, and the addresses that it opens. The
// rows read here are written as the readers of `machine-pools-page.ts` give them.

const NAMESPACE = "freelens-capi-machine-pools";
const [captured] = EXPECTED_MACHINE_POOLS["machine-pools"];

// A row as the list shows a pool that agrees with its expectation.
function readOf(expected: ExpectedMachinePool): ReadMachinePoolRow {
  return {
    name: expected.name,
    namespace: NAMESPACE,
    cluster: "a-cluster",
    clusterIsLink: true,
    replicas: expected.replicas,
    nodes: expected.nodes,
    version: expected.version,
    activities: expected.activities.map((word) => ({
      word,
      state: "",
      tone: word === "Unknown" ? "vague" : word === "Deleting" || word === "Paused" ? "terminated" : "info",
    })),
    health: expected.condition,
    tone: "ok",
    stale: expected.stale ?? false,
    status: expected.status ?? "",
  };
}

describe("poolRowProblems", () => {
  const read = readOf(captured);

  it("finds nothing in a row that agrees with its expectation, whose Status is left out when it gives none", () => {
    const { status: _status, ...without } = captured;

    expect(poolRowProblems(read, captured)).toEqual([]);
    expect(poolRowProblems({ ...read, status: "anything" }, without)).toEqual([]);
  });

  it.each([
    ["the name", { name: "another" }, "another", captured.name],
    ["the Replicas", { replicas: "1/1" }, "1/1", "0/1"],
    ["the Nodes", { nodes: "0" }, "0", "1"],
    ["the Version", { version: "v1.36.4" }, "v1.36.4", "v1.37.0"],
    ["the Condition", { health: "Healthy" }, "Healthy", "Unhealthy"],
    ["the Status", { status: "N/A" }, "N/A", "0 of 1 Machines available"],
  ])("says %s that differs, with the words read and those expected", (what, change, shown, wanted) => {
    expect(poolRowProblems({ ...read, ...change }, captured)).toEqual([
      `${captured.name}: ${what} reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`,
    ]);
  });

  it("says a Condition that lacks the mark of a stale health, on the pool that is paused alone, and one that carries it on another", () => {
    const pools = Object.values(EXPECTED_MACHINE_POOLS).flat();
    const [paused, ...others] = pools.filter((pool) => pool.stale);

    expect([paused.name, others]).toEqual([MACHINE_POOL_STATES.pools.paused, []]);
    expect(poolRowProblems(readOf(paused), paused)).toEqual([]);
    expect(poolRowProblems({ ...readOf(paused), stale: false }, paused)).toEqual([
      `${paused.name}: the Condition is not marked stale, expected the mark`,
    ]);
    expect(poolRowProblems({ ...read, stale: true }, captured)).toEqual([
      `${captured.name}: the Condition is marked stale, expected no mark`,
    ]);
  });

  it("says the activities that differ, one shown Blocked and one in a tone that its word does not allow", () => {
    const [provisioning, unknown] = read.activities;

    expect(poolRowProblems({ ...read, activities: [provisioning] }, captured)).toEqual([
      `${captured.name}: the activities reads "Provisioning", expected "Provisioning, Unknown"`,
    ]);
    expect(
      poolRowProblems({ ...read, activities: [{ ...provisioning, state: "Blocked" }, unknown] }, captured),
    ).toEqual([`${captured.name}: the activity Provisioning is Blocked, expected Progressing`]);
    expect(poolRowProblems({ ...read, activities: [provisioning, { ...unknown, tone: "ok" }] }, captured)).toEqual([
      `${captured.name}: the activity Unknown is in the tone "ok", expected one of vague`,
    ]);
  });
});

describe("modelPoolRows, the rows that the model and the cells give the objects read back", () => {
  it("reads the kinds of the rows of the page, each by its resource at v1beta2, and no KubeadmConfig", () => {
    expect(Object.keys(POOL_ROW_KINDS)).toEqual([
      "Cluster",
      "Machine",
      "MachinePool",
      "MachineHealthCheck",
      "DevMachinePool",
    ]);
    for (const resource of Object.values(POOL_ROW_KINDS)) {
      expect(resource).toMatch(/^[a-z]+\.v1beta2\.(?:infrastructure\.)?cluster\.x-k8s\.io$/);
    }
  });

  it("words the counters by the infrastructure pool read, Machines where it names a kind, replicas with none (P4)", () => {
    const set = fixtureSet("machine-pools");
    const without = set.filter((object) => object.kind !== "DevMachinePool");
    const statusOf = (objects: readonly KubeObject[]) => modelPoolRows(objects, CAPTURE)[0]?.expected.status;

    expect(statusOf(set)).toBe("0 of 1 Machines available");
    expect(statusOf(without)).toBe("0 of 1 replicas available");
  });

  it("gives each pool its namespace, and a row that a session finds in the page as the cells write it", () => {
    const [row] = modelPoolRows(fixtureSet("machine-pools"), CAPTURE);

    expect(row.namespace).toBe(NAMESPACE);
    expect(poolRowProblems(readOf(row.expected), row.expected)).toEqual([]);
  });
});

describe("poolDetailsProblems", () => {
  const expected = EXPECTED_POOL_DETAILS[captured.name];

  it("finds nothing in the words expected, and says each part that differs, one missing and one too many", () => {
    expect(poolDetailsProblems("a-pool", { ...expected }, expected)).toEqual([]);
    expect(poolDetailsProblems("a-pool", { ...expected, setBy: "", readyNodes: "0 of 1" }, expected)).toEqual([
      'a-pool: the setBy of its details read "", expected "set by the topology of its Cluster"',
      'a-pool: the readyNodes of its details read "0 of 1", expected undefined',
    ]);
    expect(poolDetailsProblems("a-pool", { ...expected, nodes: "2" }, expected)).toEqual([
      'a-pool: the nodes of its details read "2", expected "1"',
    ]);
  });
});

describe("modelPoolRowProblems", () => {
  const read = readOf(captured);
  const later: ExpectedMachinePool = { ...captured, activities: ["Unknown"] };

  it("finds nothing in a row that agrees with the model at one of the moments around its read", () => {
    expect(modelPoolRowProblems(read, [later, captured])).toEqual([]);
  });

  it("says what differs from the model at the first moment when the row agrees with none, and a pool with no row", () => {
    expect(modelPoolRowProblems({ ...read, nodes: "7" }, [captured, later])).toEqual([
      `${captured.name}: the Nodes reads "7", expected "1"`,
    ]);
    expect(modelPoolRowProblems(read, [])).toEqual([`${captured.name}: no row of the model`]);
  });
});

describe("poolStatusProblems", () => {
  const read = {
    condition: captured.condition,
    restsOn: captured.status ?? "",
    activities: captured.activities,
    notes: [],
  };

  it("finds nothing where the Status section says what the row of the list says, and says each part that differs", () => {
    expect(poolStatusProblems(read, captured)).toEqual([]);
    expect(
      poolStatusProblems({ ...read, condition: "Healthy", restsOn: "", activities: ["Unknown"] }, captured),
    ).toEqual([
      `${captured.name}: the Health of its details reads "Healthy", expected "Unhealthy"`,
      `${captured.name}: what the health rests on of its details reads "", expected ${JSON.stringify(captured.status)}`,
      `${captured.name}: the Activities of its details reads "Unknown", expected "Provisioning, Unknown"`,
    ]);
  });

  it("takes a row with no Status, of a pool that is deleting, for a section that rests on nothing", () => {
    const { status: _status, ...without } = captured;

    expect(poolStatusProblems({ ...read, restsOn: "" }, without)).toEqual([]);
    expect(poolStatusProblems(read, without)).toHaveLength(1);
  });
});

describe("ownPoolObjects, the pool that the session applies and deletes", () => {
  const set = fixtureSet("machine-pools") as unknown as KubeObject[];
  const objects = ownPoolObjects(set, captured.name);
  const ownersOf = (object: KubeObject) => object.metadata.ownerReferences ?? [];

  it("leaves out an owner that it does not copy, which the garbage collector would not find in that namespace", () => {
    const owner = { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: "another", uid: "another" };
    const among = { ...owner, name: objects[0].metadata.name };
    const owned = set.map((object) =>
      object.kind === "KubeadmConfig"
        ? { ...object, metadata: { ...object.metadata, ownerReferences: [owner] } }
        : object.kind === "DevMachinePool"
          ? { ...object, metadata: { ...object.metadata, ownerReferences: [owner, among] } }
          : object,
    ) as KubeObject[];
    const copied = ownPoolObjects(owned, captured.name);

    expect(ownersOf(copied[2])).toEqual([]);
    expect(copied[2].metadata).not.toHaveProperty("ownerReferences");
    expect(ownersOf(copied[3])).toEqual([among]);
  });

  it("leaves nothing for the garbage collector to delete after the pool, and the words of its details as they are in the set", () => {
    const { state, pools } = MACHINE_POOL_STATES;
    const states = fixtureSet(state) as unknown as KubeObject[];
    const ownedByPool = (copies: readonly KubeObject[]) =>
      copies.filter((object) =>
        ownersOf(object).some((owner) => owner.kind === "MachinePool" && owner.name === pools.autoscaled),
      );
    const copies = ownPoolObjects(states, pools.autoscaled);

    // The set has the references that the copies leave out, so that a copy that kept them would show here.
    expect(ownedByPool(states).map((object) => object.kind)).toEqual(
      expect.arrayContaining(["DevMachinePool", "KubeadmConfig"]),
    );
    expect(ownedByPool(copies)).toEqual([]);
    expect(modelPoolDetails(copies, CAPTURE)).toEqual({
      [pools.autoscaled]: EXPECTED_POOL_DETAILS[pools.autoscaled],
    });
  });

  it("copies the pool, its Cluster, its bootstrap config and its infrastructure pool to a namespace of its own, with no finalizer and the owners that are among them", () => {
    expect(objects.map((object) => object.kind)).toEqual(["Cluster", "MachinePool", "KubeadmConfig", "DevMachinePool"]);
    expect(new Set(objects.map((object) => object.metadata.namespace))).toEqual(new Set([OWN_POOL_NAMESPACE]));
    expect(objects.filter((object) => object.metadata.finalizers !== undefined)).toEqual([]);
    // The set has the finalizers that it leaves out, so that a copy that kept them would show here.
    expect(
      set.filter((object) => object.metadata.name === captured.name && object.metadata.finalizers !== undefined),
    ).not.toEqual([]);

    const names = new Set(objects.map((object) => `${object.kind} ${object.metadata.name}`));

    for (const object of objects) {
      for (const owner of object.metadata.ownerReferences ?? []) expect(names).toContain(`${owner.kind} ${owner.name}`);
    }
    expect(objects[1].metadata.ownerReferences?.map((owner) => owner.kind)).toEqual(["Cluster"]);
  });

  it("takes a namespace that the scripts accept as one of the session and that no state of the fixtures uses", () => {
    expect(ownNamespaceProblem(OWN_POOL_NAMESPACE)).toBeUndefined();
    expect(STATES.map((state) => fixtureSet(state)[0].metadata.namespace)).not.toContain(OWN_POOL_NAMESPACE);
  });

  it("refuses a pool that the set does not hold", () => {
    expect(() => ownPoolObjects(set, "another")).toThrow("The set holds no MachinePool another");
  });
});

describe("the addresses and the parts that the session opens", () => {
  it("writes the parameters of the page of the MachinePools, and the owner of the page of the Machines (P3)", () => {
    expect(machinePoolsAddress()).toMatch(/\/machine-pools$/);
    expect(new URL(machinePoolsAddress({ cluster: "ns/c", details: "ns/p" }), "http://frame").search).toBe(
      "?cluster=ns%2Fc&details=ns%2Fp",
    );
    expect(
      new URL(machinesAddress({ owner: "cluster.x-k8s.io/MachinePool/ns/p" }), "http://frame").searchParams.get(
        "owner",
      ),
    ).toBe("cluster.x-k8s.io/MachinePool/ns/p");
  });

  it("names the ten columns, and each section of the details by its test id, the shared ones by theirs", () => {
    expect(MACHINE_POOL_COLUMNS).toHaveLength(10);
    expect(
      MACHINE_POOL_SECTIONS.map(poolSectionTestId).filter((id) => !id.startsWith("capi-machine-pool-section-")),
    ).toEqual(["capi-details-section-status", "capi-details-section-conditions"]);
  });
});

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import {
  EXPECTED_MACHINE_DEPLOYMENT_DETAILS,
  EXPECTED_ROLLOUT_REASONS,
  MACHINE_DEPLOYMENT_ROWS,
  MACHINE_SET_ROWS,
} from "../integration/__tests__/machine-deployment-expectations";
import {
  deploymentRowProblems,
  deploymentsOrder,
  machinesOfOwner,
  modelDeploymentRows,
  modelProblems,
  nameOfRow,
  OWN_DEPLOYMENT_NAMESPACE,
  ownDeploymentObjects,
  REPLICA_ROW_KINDS,
  replicaDetailsProblems,
  replicaStatusProblems,
  rolloutReasonProblems,
  setRowProblems,
  setsOrder,
} from "../integration/__tests__/machine-deployments-checks";
import {
  MACHINE_DEPLOYMENT_LIST,
  MACHINE_DEPLOYMENT_SECTIONS,
  MACHINE_SET_LIST,
  MACHINE_SET_SECTIONS,
  replicaSectionTestId,
  replicasAddress,
} from "../integration/__tests__/machine-deployments-page";
import { EXPECTED_MARKS, TREE_CLUSTERS } from "../integration/__tests__/tree-expectations";
import { CAPTURE, fixtureSet, ofKind, STATES } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type {
  MachineDeploymentExpectation,
  MachineSetExpectation,
} from "../integration/__tests__/machine-deployment-expectations";
import type {
  ReadMachineDeploymentRow,
  ReadMachineSetRow,
  ReadReplicaRow,
} from "../integration/__tests__/machine-deployments-page";

// What the session of the MachineDeployments and of the MachineSets decides from what it reads in the frame (SPEC-0009,
// "Tests", "In Freelens, on the definitions and the fixtures"), with no app (`machine-deployments-checks.ts`). The rows
// read here are written as the readers of `machine-deployments-page.ts` give them.

const TONES: Readonly<Record<string, string>> = { Healthy: "ok", Unknown: "vague", "N/A": "" };

// The cells that the two kinds have alike, as the list shows an object that agrees with its expectation.
function alike(state: string, name: string, health: string, activities: string): Omit<ReadReplicaRow, "status"> {
  const [word, stale] = health.split(" ");

  return {
    name,
    namespace: TREE_CLUSTERS[state],
    cluster: TREE_CLUSTERS[state],
    clusterIsLink: true,
    replicas: "",
    version: "",
    activities: activities.split(", ").map((activity) => ({
      word: activity,
      state: "",
      tone:
        activity === "Unknown"
          ? "vague"
          : ["Deleting", "Paused", "Rollout paused"].includes(activity)
            ? "terminated"
            : "info",
    })),
    health: word,
    tone: TONES[word] ?? "warning",
    stale: stale === "stale",
  };
}

function readDeployment(expected: MachineDeploymentExpectation): ReadMachineDeploymentRow {
  const [state, , replicas, upToDate, version, , health, activities, status] = expected;

  return { ...alike(state, nameOfRow(expected), health, activities), replicas, version, upToDate, status };
}

function readSet(expected: MachineSetExpectation): ReadMachineSetRow {
  const [state, , owner, revision, replicas, version, health, activities, status] = expected;
  const alone = owner === "Stand-alone";

  return {
    ...alike(state, nameOfRow(expected), health, activities),
    replicas,
    version,
    status,
    revision,
    machineDeployment: alone ? owner : nameOfRow([state, owner]),
    machineDeploymentIsLink: !alone,
  };
}

function rowOf<Row extends readonly [string, string, ...unknown[]]>(rows: readonly Row[], state: string): Row {
  const found = rows.find((row) => row[0] === state);

  if (found === undefined) throw new Error(`No row of ${state}`);
  return found;
}

const HEALTHY = rowOf(MACHINE_DEPLOYMENT_ROWS, "healthy");
const HEALTHY_SET = rowOf(MACHINE_SET_ROWS, "healthy");
const HEALTHY_NAME = "freelens-capi-healthy-md-0-m9x7h";
const HEALTHY_SET_NAME = "freelens-capi-healthy-md-0-m9x7h-m5gtb";

describe("the problems of a row", () => {
  it("are none for a row that agrees with its expectation, whatever its state", () => {
    expect(MACHINE_DEPLOYMENT_ROWS.flatMap((row) => deploymentRowProblems(readDeployment(row), row))).toEqual([]);
    expect(MACHINE_SET_ROWS.flatMap((row) => setRowProblems(readSet(row), row))).toEqual([]);
  });

  it.each([
    ["the name", { name: "another" }, "another", HEALTHY_NAME],
    ["the Cluster", { cluster: "another" }, "another", "freelens-capi-healthy"],
    ["the Replicas", { replicas: "1/2" }, "1/2", "2/2"],
    ["the Version", { version: "v1.0.0" }, "v1.0.0", HEALTHY[4]],
    ["the Condition", { health: "Unhealthy", tone: "warning" }, "Unhealthy", "Healthy"],
    ["the Status", { status: "N/A" }, "N/A", "Available"],
    ["the Up to date", { upToDate: "1/2" }, "1/2", "2/2"],
  ])(
    "say %s of a MachineDeployment that differs, with the words read and those expected",
    (what, change, shown, wanted) => {
      expect(deploymentRowProblems({ ...readDeployment(HEALTHY), ...change }, HEALTHY)).toEqual([
        `${HEALTHY_NAME}: ${what} reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`,
      ]);
    },
  );

  it.each([
    ["the MachineDeployment", { machineDeployment: "another" }, "another", HEALTHY_NAME],
    ["the Revision", { revision: "1 Old" }, "1 Old", "1 Current"],
  ])("say %s of a MachineSet that differs", (what, change, shown, wanted) => {
    expect(setRowProblems({ ...readSet(HEALTHY_SET), ...change }, HEALTHY_SET)).toEqual([
      `${HEALTHY_SET_NAME}: ${what} reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`,
    ]);
  });

  it("say a reference that is text, and a Stand-alone that is a link", () => {
    const alone = rowOf(
      MACHINE_SET_ROWS.filter(([, , owner]) => owner === "Stand-alone"),
      "machine-without-node",
    );

    expect(deploymentRowProblems({ ...readDeployment(HEALTHY), clusterIsLink: false }, HEALTHY)).toEqual([
      `${HEALTHY_NAME}: the Cluster is text, expected a link`,
    ]);
    expect(setRowProblems({ ...readSet(HEALTHY_SET), machineDeploymentIsLink: false }, HEALTHY_SET)).toEqual([
      `${HEALTHY_SET_NAME}: the MachineDeployment is text, expected a link`,
    ]);
    expect(setRowProblems({ ...readSet(alone), machineDeploymentIsLink: true }, alone)).toEqual([
      "freelens-capi-without-node-without-node: the MachineDeployment is a link, expected text",
    ]);
  });

  it("say a mark stale that lacks or is too many, a tone that its word does not allow, and the activities", () => {
    const paused = rowOf(MACHINE_DEPLOYMENT_ROWS, "paused");
    const read = readDeployment(HEALTHY);
    const [idle] = read.activities;

    expect(deploymentRowProblems({ ...readDeployment(paused), stale: false }, paused)).toEqual([
      `${nameOfRow(paused)}: the Condition is not marked stale, expected the mark`,
    ]);
    expect(deploymentRowProblems({ ...read, stale: true }, HEALTHY)).toEqual([
      `${HEALTHY_NAME}: the Condition is marked stale, expected no mark`,
    ]);
    expect(deploymentRowProblems({ ...read, tone: "error" }, HEALTHY)).toEqual([
      `${HEALTHY_NAME}: the Condition Healthy is in the tone "error", expected one of ok`,
    ]);
    for (const [state, word, tones] of [
      ["no-status", "Unknown", "vague"],
      ["scaling-down", "Degraded", "info, warning, error"],
      ["provisioning", "Unhealthy", "info, warning, error"],
    ]) {
      const row = rowOf(MACHINE_DEPLOYMENT_ROWS, state);

      expect(deploymentRowProblems({ ...readDeployment(row), tone: "ok" }, row)).toEqual([
        `${nameOfRow(row)}: the Condition ${word} is in the tone "ok", expected one of ${tones}`,
      ]);
    }
    expect(deploymentRowProblems({ ...read, activities: [idle, idle] }, HEALTHY)).toEqual([
      `${HEALTHY_NAME}: the activities reads "Idle, Idle", expected "Idle"`,
    ]);
    expect(deploymentRowProblems({ ...read, activities: [{ ...idle, state: "Blocked" }] }, HEALTHY)).toEqual([
      `${HEALTHY_NAME}: the activity Idle is Blocked, expected Progressing`,
    ]);
  });

  it("allow each health of the two kinds the tones that the session of the tree allows it", () => {
    const marks = Object.entries(EXPECTED_MARKS).flatMap(([state, all]) =>
      all.flatMap((mark) => {
        const [kind, name] = mark.text.split(" ");
        const row = [...MACHINE_DEPLOYMENT_ROWS].find((each) => each[0] === state && nameOfRow(each) === name);

        return kind === "MachineDeployment" && row !== undefined ? [{ mark, row }] : [];
      }),
    );

    expect(marks.length).toBeGreaterThan(0);
    for (const { mark, row } of marks) {
      for (const tone of mark.tones) expect(deploymentRowProblems({ ...readDeployment(row), tone }, row)).toEqual([]);
    }
  });
});

describe("modelProblems, a row against the model at the times around its read", () => {
  const problemsOf = (read: { name: string; word: string }, expected: string) =>
    read.word === expected ? [] : [`${read.name}: ${read.word}, expected ${expected}`];

  it("finds nothing when the row agrees with one of the times, and says the differences from the first otherwise", () => {
    const read = { name: "a", word: "Idle" };

    expect(modelProblems(read, ["Unknown", "Idle"], problemsOf)).toEqual([]);
    expect(modelProblems(read, ["Unknown", "Paused"], problemsOf)).toEqual(["a: Idle, expected Unknown"]);
    expect(modelProblems(read, [], problemsOf)).toEqual(["a: no row of the model"]);
  });
});

describe("the rows that the model gives the objects read back", () => {
  it("rest on the kinds that the two pages read, each by its resource at v1beta2", () => {
    expect(Object.keys(REPLICA_ROW_KINDS)).toEqual([
      "Cluster",
      "MachineDeployment",
      "MachineSet",
      "Machine",
      "MachineHealthCheck",
    ]);
    for (const [kind, resource] of Object.entries(REPLICA_ROW_KINDS)) {
      expect(resource).toBe(`${kind.toLowerCase()}s.v1beta2.cluster.x-k8s.io`);
    }
  });

  it("refuse an object whose Cluster is of no state, which no row could name", () => {
    const [deployment] = ofKind(fixtureSet("healthy"), "MachineDeployment");
    const other = { ...deployment, spec: { ...(deployment as unknown as KubeObject).spec, clusterName: "another" } };

    expect(() => modelDeploymentRows([other as unknown as KubeObject], CAPTURE)).toThrow(
      `${HEALTHY_NAME} is of the Cluster another, which no state of the fixtures has`,
    );
  });
});

// A MachineSet of a Cluster, with its controller and its revision when it has them.
function set(cluster: string, name: string, owner?: string, revision?: string): KubeObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "MachineSet",
    metadata: {
      name,
      namespace: "n",
      ...(revision === undefined ? {} : { annotations: { "machinedeployment.clusters.x-k8s.io/revision": revision } }),
      ...(owner === undefined
        ? {}
        : {
            ownerReferences: [
              { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachineDeployment", name: owner, controller: true },
            ],
          }),
    },
    spec: { clusterName: cluster },
  } as unknown as KubeObject;
}

function deployment(cluster: string, name: string): KubeObject {
  return { ...set(cluster, name), kind: "MachineDeployment" };
}

describe("the default orders of the two lists (P4, P6)", () => {
  it("put the MachineDeployments by the Cluster and then by the name, and leave the other kinds out", () => {
    expect(deploymentsOrder([deployment("b", "a"), deployment("a", "z"), set("a", "s"), deployment("a", "c")])).toEqual(
      ["n/c", "n/z", "n/a"],
    );
  });

  it("put the MachineSets by the Cluster, the MachineDeployment, the revision, the highest first by its number, and the name", () => {
    expect(
      setsOrder([
        set("b", "first", "md", "1"),
        set("a", "alone"),
        set("a", "nine", "md-0", "9"),
        set("a", "no-revision", "md-0"),
        set("a", "ten", "md-0", "10"),
        set("a", "signed", "md-0", "+12"),
        set("a", "below-none", "md-0", "-1"),
        set("a", "no-number", "md-0", "12a"),
        set("a", "ten-again", "md-0", "10"),
        set("a", "other", "md-1", "11"),
        set("a", "empty", "md-0", ""),
        deployment("a", "md-0"),
      ]),
    ).toEqual([
      ...["n/signed", "n/ten", "n/ten-again", "n/nine", "n/below-none"],
      ...["n/empty", "n/no-number", "n/no-revision", "n/other"],
      ...["n/alone", "n/first"],
    ]);
  });
});

describe("the problems of why the Machines are not up to date", () => {
  const [rolling, onDelete] = EXPECTED_ROLLOUT_REASONS;
  const lines = rolling.lines.join("");
  const read = { tooltip: `${rolling.activity}${lines}`, details: lines };
  const name = nameOfRow([rolling.state, rolling.name]);

  it("are none for the words expected, whatever the space between the lines, and for a note among others of the details", () => {
    const [note] = onDelete.lines;

    expect(rolloutReasonProblems(read, rolling)).toEqual([]);
    expect(
      rolloutReasonProblems(
        { tooltip: `Rolling out ${rolling.lines.join(" ")}`, details: rolling.lines.join(" ") },
        rolling,
      ),
    ).toEqual([]);
    expect(rolloutReasonProblems({ tooltip: note, details: `Another note. ${note} One more.` }, onDelete)).toEqual([]);
  });

  it("say a tooltip with no activity, a message with a line left out, and a rollout said to run where nothing rolls out", () => {
    const [first, second] = rolling.lines;
    const wanted = JSON.stringify(`${first} ${second}`);

    expect(rolloutReasonProblems({ ...read, tooltip: lines }, rolling)).toEqual([
      `${name}: the tooltip of its Up to date reads ${JSON.stringify(lines)}, expected ${JSON.stringify(`Rolling out ${first} ${second}`)}`,
    ]);
    expect(rolloutReasonProblems({ ...read, details: first }, rolling)).toEqual([
      `${name}: the Status of its details reads ${JSON.stringify(first)}, expected ${wanted}`,
    ]);
    expect(rolloutReasonProblems(read, onDelete)).toHaveLength(2);
  });
});

describe("the problems of the details", () => {
  const [, rollingOut] = EXPECTED_MACHINE_DEPLOYMENT_DETAILS;
  const { texts, sets = [] } = rollingOut;
  const name = "freelens-capi-rolling-out-md-0-t96dp";
  const revision = "capi-machine-deployment-revision";

  it("are none for the words and the rows expected", () => {
    expect(replicaDetailsProblems({ texts, sets }, rollingOut)).toEqual([]);
  });

  it("say a text that differs, one that the details do not show and one that is not expected", () => {
    const { [revision]: _revision, ...without } = texts;

    expect(replicaDetailsProblems({ texts: { ...texts, [revision]: "1" }, sets }, rollingOut)).toEqual([
      `${name}: ${revision} reads "1", expected "2"`,
    ]);
    expect(replicaDetailsProblems({ texts: without, sets }, rollingOut)).toEqual([
      `${name}: no ${revision}, expected "2"`,
    ]);
    expect(replicaDetailsProblems({ texts: { ...texts, more: "words" }, sets }, rollingOut)).toEqual([
      `${name}: more reads "words", expected none`,
    ]);
  });

  it("say the rows of the MachineSets that are missing, in another order, or with another cell", () => {
    const [current, old] = sets;

    expect(replicaDetailsProblems({ texts, sets: [current] }, rollingOut)).toEqual([
      `${name}: 1 rows of the MachineSets, expected 2`,
    ]);
    expect(replicaDetailsProblems({ texts }, rollingOut)).toEqual([`${name}: 0 rows of the MachineSets, expected 2`]);
    expect(replicaDetailsProblems({ texts, sets: [old, current] }, rollingOut)).toContain(
      `${name}: the revision of the row 1 of the MachineSets reads "1 Old", expected "2 Current"`,
    );
    expect(replicaDetailsProblems({ texts, sets: [current, { ...old, machines: "0 Machines" }] }, rollingOut)).toEqual([
      `${name}: the machines of the row 2 of the MachineSets reads "0 Machines", expected "2 Machines: 2 Healthy"`,
    ]);
  });

  it("say a Status with another health, another mark stale or other activities than the row", () => {
    const row = { name: "a", health: "Healthy stale", activities: "Paused" };

    expect(replicaStatusProblems({ health: "Healthy", stale: true, activities: ["Paused"] }, row)).toEqual([]);
    expect(replicaStatusProblems({ health: "Healthy", stale: false, activities: ["Paused"] }, row)).toEqual([
      "a: its details read the health Healthy, its row Healthy stale",
    ]);
    expect(replicaStatusProblems({ health: "Healthy", stale: true, activities: ["Idle", "Paused"] }, row)).toEqual([
      "a: its details read the activities Idle, Paused, its row Paused",
    ]);
  });
});

describe("machinesOfOwner (P10)", () => {
  const rolling = fixtureSet("rolling-out");
  const owner = "freelens-capi-rolling-out-md-0-t96dp";

  it("gives the Machines of a MachineSet, and those of a MachineDeployment through its MachineSets, sorted", () => {
    const current = machinesOfOwner(rolling, "MachineSet", `${owner}-k525t`);
    const old = machinesOfOwner(rolling, "MachineSet", `${owner}-xkg62`);

    expect(current).toEqual([`${owner}-k525t-b5t8n`]);
    expect(old).toEqual([`${owner}-xkg62-kkdsc`, `${owner}-xkg62-tfl6d`]);
    expect(machinesOfOwner(rolling, "MachineDeployment", owner)).toEqual([...current, ...old]);
    expect(machinesOfOwner([...rolling].reverse(), "MachineDeployment", owner)).toEqual([...current, ...old]);
  });

  it("counts no Machine by its label, nor by a reference that does not control it, nor one to another kind", () => {
    const change = (update: (metadata: KubeObject["metadata"]) => unknown) =>
      rolling.map((object) =>
        object.metadata.name === `${owner}-k525t-b5t8n` && object.kind === "Machine"
          ? ({ ...object, metadata: update(object.metadata) } as KubeObject)
          : object,
      );
    const machinesOf = (objects: readonly KubeObject[]) => machinesOfOwner(objects, "MachineSet", `${owner}-k525t`);
    const labelled = change(({ ownerReferences: _references, ...metadata }) => ({
      ...metadata,
      labels: { "cluster.x-k8s.io/set-name": `${owner}-k525t` },
    }));

    expect(machinesOf(labelled)).toEqual([]);
    for (const wrong of [{ controller: false }, { kind: "MachinePool" }, { apiVersion: "example.com/v1" }]) {
      expect(
        machinesOf(
          change((metadata) => ({
            ...metadata,
            ownerReferences: metadata.ownerReferences?.map((reference) => ({ ...reference, ...wrong })),
          })),
        ),
        JSON.stringify(wrong),
      ).toEqual([]);
    }
  });
});

describe("ownDeploymentObjects, the objects of the namespace of the session (P13)", () => {
  const states = fixtureSet("rollout-states");
  const name = "freelens-capi-rollout-states-on-delete";
  const own = ownDeploymentObjects(states, name);

  it("are its Cluster, the MachineDeployment, its MachineSets and their Machines, and nothing of another", () => {
    expect(own.map(({ kind, metadata }) => `${kind} ${metadata.name}`).sort()).toEqual(
      [
        "Cluster freelens-capi-rollout-states",
        `MachineDeployment ${name}`,
        `MachineSet ${name}-9tgkt`,
        `MachineSet ${name}-wrd8d`,
        ...machinesOfOwner(states, "MachineDeployment", name).map((machine) => `Machine ${machine}`),
      ].sort(),
    );
  });

  it("are in the namespace of the session, which the scripts accept and no state has, with no finalizer", () => {
    expect(ownNamespaceProblem(OWN_DEPLOYMENT_NAMESPACE)).toBeUndefined();
    expect(STATES.map((state) => TREE_CLUSTERS[state])).not.toContain(OWN_DEPLOYMENT_NAMESPACE);
    for (const { metadata } of own) {
      expect(metadata.namespace).toBe(OWN_DEPLOYMENT_NAMESPACE);
      expect(metadata).not.toHaveProperty("finalizers");
    }
    expect(states.some(({ metadata }) => "finalizers" in metadata)).toBe(true);
  });

  it("keep the owner references to each other alone, by which the views find the MachineSets and the Machines", () => {
    const names = own.map(({ metadata }) => metadata.name);
    const owners = own.flatMap(({ metadata }) => metadata.ownerReferences ?? []);

    expect(machinesOfOwner(own, "MachineDeployment", name)).toEqual(machinesOfOwner(states, "MachineDeployment", name));
    expect(machinesOfOwner(own, "MachineDeployment", name).length).toBeGreaterThan(0);
    expect(owners.filter((owner) => !names.includes(owner.name))).toEqual([]);
    for (const { metadata } of own) expect(metadata.ownerReferences).not.toEqual([]);

    // A reference to an object that the session does not make, which the API server could not resolve, stays out.
    const outside = { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: "another", uid: "none" };
    const owned = states.map((object) =>
      object.kind === "MachineDeployment"
        ? ({ ...object, metadata: { ...object.metadata, ownerReferences: [outside] } } as KubeObject)
        : object,
    );
    const [deployment] = ownDeploymentObjects(owned, name).filter(({ kind }) => kind === "MachineDeployment");

    expect(deployment.metadata).not.toHaveProperty("ownerReferences");
  });

  it("fail on a name that the set does not hold", () => {
    expect(() => ownDeploymentObjects(states, "another")).toThrow("The set holds no MachineDeployment another");
  });
});

describe("the addresses and the sections of the two pages", () => {
  it("open each page with its parameters, and none of no value", () => {
    expect(replicasAddress(MACHINE_DEPLOYMENT_LIST)).toMatch(/\/machine-deployments$/);
    expect(replicasAddress(MACHINE_SET_LIST)).toMatch(/\/machine-sets$/);
    expect(replicasAddress(MACHINE_SET_LIST, { cluster: "a/b", details: "a/c" })).toMatch(
      /\/machine-sets\?cluster=a%2Fb&details=a%2Fc$/,
    );
  });

  it("find each section by its test id, the Rollout for a MachineDeployment alone", () => {
    expect(
      MACHINE_DEPLOYMENT_SECTIONS.map((section) => replicaSectionTestId(MACHINE_DEPLOYMENT_LIST, section)),
    ).toEqual([
      "capi-details-section-status",
      "capi-machine-deployment-section-place",
      "capi-machine-deployment-section-replicas",
      "capi-machine-deployment-section-versions",
      "capi-machine-deployment-section-rollout",
      "capi-machine-deployment-section-machines",
      "capi-machine-deployment-section-template",
      "capi-machine-deployment-section-remediation",
      "capi-details-section-conditions",
    ]);
    expect(replicaSectionTestId(MACHINE_SET_LIST, "machines")).toBe("capi-machine-set-section-machines");
    expect(replicaSectionTestId(MACHINE_SET_LIST, "conditions")).toBe("capi-details-section-conditions");
    expect(MACHINE_DEPLOYMENT_SECTIONS.filter((section) => !MACHINE_SET_SECTIONS.includes(section))).toEqual([
      "rollout",
    ]);
  });
});

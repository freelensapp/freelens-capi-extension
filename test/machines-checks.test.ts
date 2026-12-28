import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORDER,
  EXPECTED_MACHINES,
  EXPECTED_STATUSES,
  MACHINE_STATES,
} from "../integration/__tests__/machine-expectations";
import {
  certificatesProblems,
  comparableText,
  modelRowProblems,
  modelRows,
  orderProblems,
  ROW_KINDS,
  rowProblems,
  sharedSectionDifferences,
  stageProblems,
} from "../integration/__tests__/machines-checks";
import { CAPTURE, fixtureSet, STATES } from "./fixture-sets";

import type { ExpectedMachine } from "../integration/__tests__/machine-expectations";
import type { ReadMachineRow, ReadStage } from "../integration/__tests__/machines-page";

// What the session of the Machines decides from what it reads in the frame (SPEC-0008, "Tests", "In Freelens, on the
// definitions and the fixtures"), with no app (`integration/__tests__/machines-checks.ts`): a row against its
// expectation, with its Status, the rows that the model and the cells give the objects read back, the order of the
// rows, the shared sections of one Machine in two places (P1), the stages of a deletion (P6) and the certificates
// (P5). The rows read here are written as the readers of `machines-page.ts` give them.

function expectedOf(state: string, name: string): ExpectedMachine {
  const expected = EXPECTED_MACHINES[state]?.find((machine) => machine.name === name);

  if (expected === undefined) throw new Error(`No expectation of ${name} in ${state}`);
  return expected;
}

// A row as the list shows a Machine that agrees with its expectation.
function readOf(expected: ExpectedMachine, namespace: string): ReadMachineRow {
  return {
    name: expected.name,
    namespace,
    cluster: "a-cluster",
    clusterIsLink: true,
    role: expected.role,
    node: expected.node.text,
    nodeGone: expected.node.gone,
    version: expected.version.text,
    versionMark: expected.version.mark,
    activities: expected.activities.map((word) => ({
      word,
      state: expected.blocked?.includes(word) ? "Blocked" : "",
      tone: word === "Idle" ? "info" : word === "Deleting" ? "terminated" : "warning",
    })),
    health: expected.condition,
    tone: "ok",
    stale: false,
    status: expected.status ?? "Ready",
  };
}

describe("rowProblems", () => {
  const outdated = expectedOf(MACHINE_STATES.state, MACHINE_STATES.machines.outdated);
  const nodeGone = expectedOf(MACHINE_STATES.state, MACHINE_STATES.machines.nodeGone);

  it("finds nothing in a row that agrees with its expectation", () => {
    expect(rowProblems(readOf(outdated, MACHINE_STATES.namespace), outdated)).toEqual([]);
    expect(rowProblems(readOf(nodeGone, MACHINE_STATES.namespace), nodeGone)).toEqual([]);
  });

  it("says each cell that differs, with the words read and those expected", () => {
    const read: ReadMachineRow = {
      ...readOf(nodeGone, MACHINE_STATES.namespace),
      role: "Control plane",
      nodeGone: false,
      version: "v1.36.4",
      versionMark: "Updating",
      health: "Healthy",
      activities: [{ word: "Idle", state: "", tone: "info" }],
    };

    expect(rowProblems(read, nodeGone)).toEqual([
      `${nodeGone.name}: the Role reads "Control plane", expected "Worker"`,
      `${nodeGone.name}: the mark Gone of the Node reads false, expected true`,
      `${nodeGone.name}: the Version reads "v1.36.4", expected "v1.37.0"`,
      `${nodeGone.name}: the mark of the Version reads "Updating", expected undefined`,
      `${nodeGone.name}: the Condition reads "Healthy", expected "Unhealthy"`,
      `${nodeGone.name}: the activities reads "Idle", expected "Provisioning"`,
    ]);
  });

  it("says the Node and a mark that the row lacks", () => {
    const read: ReadMachineRow = { ...readOf(outdated, MACHINE_STATES.namespace), node: "N/A", versionMark: undefined };

    expect(rowProblems(read, outdated)).toEqual([
      `${outdated.name}: the Node reads "N/A", expected "${outdated.name}"`,
      `${outdated.name}: the mark of the Version reads undefined, expected "Updating"`,
    ]);
  });

  it("says an activity in a tone that its word does not allow", () => {
    const read: ReadMachineRow = {
      ...readOf(outdated, MACHINE_STATES.namespace),
      activities: [{ word: "Idle", state: "", tone: "error" }],
    };

    expect(rowProblems(read, outdated)).toEqual([
      `${outdated.name}: the activity Idle is in the tone "error", expected one of info`,
    ]);
  });
});

describe("the state of an activity of a row", () => {
  const blocked = expectedOf("control-plane-single", "freelens-capi-control-plane-single-k4n7w-p9r2t");
  const read = readOf(blocked, "freelens-capi-control-plane-single");

  it("is Blocked in the tone of a warning where the expectation names it so, the Remediating of control-plane-single (SPEC-0011, P16)", () => {
    expect(blocked.blocked).toEqual(["Remediating"]);
    expect(rowProblems(read, blocked)).toEqual([]);
  });

  it("tells a Blocked activity shown Progressing, in a tone that a Progressing one allows, and one shown in another tone", () => {
    const shown = (state: string, tone: string): ReadMachineRow => ({
      ...read,
      activities: read.activities.map((each) => (each.word === "Remediating" ? { ...each, state, tone } : each)),
    });

    expect(rowProblems(shown("", "info"), blocked)).toEqual([
      `${blocked.name}: the activity Remediating is Progressing, expected Blocked`,
      `${blocked.name}: the activity Remediating is in the tone "info", expected one of warning`,
    ]);
    expect(rowProblems(shown("", "warning"), blocked)).toEqual([
      `${blocked.name}: the activity Remediating is Progressing, expected Blocked`,
    ]);
  });

  it("tells a Progressing activity shown Blocked", () => {
    const { blocked: _blocked, ...progressing } = blocked;

    expect(rowProblems(read, progressing)).toEqual([
      `${blocked.name}: the activity Remediating is Blocked, expected Progressing`,
    ]);
  });
});

describe("the Status of a row", () => {
  const nodeGone: ExpectedMachine = {
    ...expectedOf(MACHINE_STATES.state, MACHINE_STATES.machines.nodeGone),
    status: EXPECTED_STATUSES[MACHINE_STATES.state][MACHINE_STATES.machines.nodeGone],
  };

  it("is compared with the one that the expectation gives, with the words read and those expected", () => {
    expect(rowProblems({ ...readOf(nodeGone, MACHINE_STATES.namespace), status: "Ready" }, nodeGone)).toEqual([
      `${nodeGone.name}: the Status reads "Ready", expected "NodeHealthy: Node ${nodeGone.name} has been deleted while the Machine still exists"`,
    ]);
  });

  it("is left out when the expectation gives none", () => {
    const { status: _status, ...without } = nodeGone;

    expect(rowProblems({ ...readOf(nodeGone, MACHINE_STATES.namespace), status: "anything" }, without)).toEqual([]);
  });
});

describe("modelRows, the rows that the model and the cells give the objects read back", () => {
  const everySet = STATES.flatMap((state) => fixtureSet(state));

  it("reads the kinds of the rows of the page, each by its resource at v1beta2", () => {
    expect(Object.keys(ROW_KINDS)).toEqual([
      "Cluster",
      "Machine",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "MachineHealthCheck",
      "ClusterClass",
    ]);
    for (const resource of Object.values(ROW_KINDS)) expect(resource).toMatch(/^[a-z]+\.v1beta2\.cluster\.x-k8s\.io$/);
  });

  it("gives a row to every Machine of every set at once, the 103 of the default order, each with a Status", () => {
    const rows = modelRows(everySet, CAPTURE);

    expect(rows.map((row) => `${row.namespace}/${row.expected.name}`).sort()).toEqual([...DEFAULT_ORDER].sort());
    for (const row of rows) expect(row.expected.status, row.expected.name).not.toBe("");
  });

  it.each(Object.keys(EXPECTED_MACHINES))(
    "gives the Machines of %s, read among every set, the rows and the Statuses that machine-expectations.ts writes by hand",
    (state) => {
      const names = EXPECTED_MACHINES[state].map((machine) => machine.name);
      const rows = modelRows(everySet, CAPTURE)
        .filter((row) => names.includes(row.expected.name))
        .map((row) => row.expected);

      for (const expected of EXPECTED_MACHINES[state]) {
        const {
          certificates: _certificates,
          stages: _stages,
          drainLines: _drainLines,
          atCapture,
          ...listed
        } = expected;

        expect(rows.find((row) => row.name === expected.name)).toEqual({
          ...listed,
          activities: atCapture ?? listed.activities,
          status: EXPECTED_STATUSES[state][expected.name],
        });
      }
    },
  );

  it("gives a row that a session finds in the page as the cells write it, and tells a cell of the page that differs", () => {
    const [row] = modelRows(fixtureSet("rolling-out"), CAPTURE).filter(
      (each) => each.expected.name === "freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n",
    );
    const read = readOf(row.expected, row.namespace);

    expect(row.expected).toMatchObject({ condition: "Unhealthy", activities: ["Provisioning"] });
    expect(row.expected.status).toMatch(/^NodeHealthy: Node\.Ready: /);
    expect(rowProblems(read, row.expected)).toEqual([]);
    expect(rowProblems({ ...read, node: "another-node" }, row.expected)).toEqual([
      `${row.expected.name}: the Node reads "another-node", expected ${JSON.stringify(row.expected.node.text)}`,
    ]);
  });
});

describe("modelRowProblems", () => {
  const outdated = expectedOf(MACHINE_STATES.state, MACHINE_STATES.machines.outdated);
  const later: ExpectedMachine = { ...outdated, activities: ["Provisioning"] };
  const read = readOf(outdated, MACHINE_STATES.namespace);

  it("finds nothing in a row that agrees with the model at one of the moments around its read", () => {
    expect(modelRowProblems(read, [outdated, later])).toEqual([]);
    expect(modelRowProblems(read, [later, outdated])).toEqual([]);
  });

  it("says what differs from the model at the first moment when the row agrees with none", () => {
    expect(modelRowProblems({ ...read, health: "Unknown" }, [outdated, later])).toEqual(
      rowProblems({ ...read, health: "Unknown" }, outdated),
    );
    expect(modelRowProblems({ ...read, health: "Unknown" }, [outdated, later])).toHaveLength(1);
  });

  it("says that the model gave no row when it gave none", () => {
    expect(modelRowProblems(read, [])).toEqual([`${read.name}: no row of the model`]);
  });
});

describe("orderProblems", () => {
  const expected = ["a/one", "a/two", "b/three", "b/four"];

  it("finds nothing when the rows are those expected, in their order", () => {
    expect(orderProblems(expected, expected)).toEqual([]);
  });

  it("says a row out of its place", () => {
    expect(orderProblems(["a/two", "a/one", "b/three", "b/four"], expected)).toEqual([
      "a/two is at the place 1, expected at 2",
      "a/one is at the place 2, expected at 1",
    ]);
  });

  it("says a row missing and one not expected, and keeps the order of the others", () => {
    expect(orderProblems(["a/one", "c/five", "b/three", "b/four"], expected)).toEqual([
      "a/two is not listed",
      "c/five is listed and not expected",
    ]);
  });
});

describe("sharedSectionDifferences (P1)", () => {
  const page = {
    status: "Ready True since 2026-12-08 10:00:00, 25m",
    place: "Cluster [freelens-capi-healthy](cluster:freelens-capi-healthy/freelens-capi-healthy)",
    infrastructure: "Object DevMachine [freelens-capi-healthy-d2lgq-zqlcx](link)",
    bootstrap: "Object KubeadmConfig [freelens-capi-healthy-d2lgq-zqlcx](node:bootstrap/KubeadmConfig/x)",
  };
  const tree = {
    status: "Ready True since 2026-12-08 10:00:00, 26m",
    infrastructure: "Object DevMachine [freelens-capi-healthy-d2lgq-zqlcx](node:infrastructure/DevMachine/x)",
    bootstrap: "Object KubeadmConfig [freelens-capi-healthy-d2lgq-zqlcx](node:bootstrap/KubeadmConfig/x)",
  };

  it("leaves out the section Place, the targets of the controls and the durations", () => {
    expect(sharedSectionDifferences(page, tree)).toEqual([]);
  });

  it("says a section that one place alone shows, and a section that differs", () => {
    expect(
      sharedSectionDifferences(
        { ...page, taints: "Taints a=b" },
        { ...tree, versions: "Wanted v1.37.0", infrastructure: "Object DevMachine another" },
      ),
    ).toEqual([
      'infrastructure: the page shows "Object DevMachine freelens-capi-healthy-d2lgq-zqlcx", the tree "Object DevMachine another"',
      "taints: shown on the page alone",
      "versions: shown in the tree alone",
    ]);
  });

  it("reads a duration of the host as one word, and keeps a name that holds digits and letters", () => {
    expect(comparableText("since 5m12s, lasted 45s, 3h5m, 2d")).toBe(
      "since <duration>, lasted <duration>, <duration>, <duration>",
    );
    expect(comparableText("freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg on 8dcql, v1.37.0")).toBe(
      "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg on 8dcql, v1.37.0",
    );
    // The last of a row, with the title of the next row after it.
    expect(comparableText("stale Paused since 2026-01-01T00:00:00Z, 6m2sNotesThe availability")).toBe(
      "stale Paused since 2026-01-01T00:00:00Z, <duration>NotesThe availability",
    );
  });
});

describe("stageProblems (P6)", () => {
  const read: ReadStage[] = [
    { id: "pre-drain", state: "done", text: "Pre-drain hooks done" },
    { id: "drain", state: "in-progress", text: "Drain DrainingNode, in progress" },
    { id: "volumes", state: "not-yet", text: "Volumes not yet" },
  ];

  it("finds nothing when each stage is in the state expected, by its id or by its words", () => {
    expect(stageProblems(read, { "pre-drain": "done", drain: "in progress", volumes: "not yet" })).toEqual([]);
    expect(stageProblems(read, { "pre-drain": "done", drain: "in-progress", volumes: "not-yet" })).toEqual([]);
  });

  it("says a stage in another state, one missing and one too many", () => {
    expect(stageProblems(read, { "pre-drain": "skipped", drain: "in progress", node: "not yet" })).toEqual([
      "the stage pre-drain: done, expected skipped (Pre-drain hooks done)",
      "the stage node: shown 0 times, expected once, not yet",
      "the stage volumes: shown, not yet, and not expected",
    ]);
  });
});

describe("certificatesProblems (P5)", () => {
  const expected = { tone: "warning" as const, left: "in 19d", threshold: "rolled 30 days before" };

  it("finds nothing when the certificates read as expected", () => {
    expect(certificatesProblems("cp", expected, expected)).toEqual([]);
  });

  it("says each field that differs, and a section that is not there", () => {
    expect(certificatesProblems("cp", { ...expected, tone: "error", left: "expired 2d ago" }, expected)).toEqual([
      'cp: the tone of the certificates reads "error", expected "warning"',
      'cp: the left of the certificates reads "expired 2d ago", expected "in 19d"',
    ]);
    expect(certificatesProblems("cp", undefined, expected)).toEqual(["cp: no section Certificates, expected one"]);
  });
});

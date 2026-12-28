// What the session of the ClusterClasses decides from what it reads in Freelens, with no app (SPEC-0012, "Tests"; P4, P11,
// P12, P13, P16, "Safety"): each check passes on what the session expects, and says each thing that differs.

import { describe, expect, it } from "vitest";
import {
  EXPECTED_CLUSTER_CLASSES,
  EXPECTED_FULL_TABLES,
  EXPECTED_TOPOLOGIES,
  TABLE_FLOORS,
  TOPOLOGY_STATES,
} from "../integration/__tests__/cluster-class-expectations";
import {
  CLASS_ROW_KINDS,
  classDetailsProblems,
  classRowProblems,
  classTablesProblems,
  definitionRequestsByName,
  kubeadmTemplateRequests,
  markedTextsOf,
  modelClassRows,
  tableBoxesProblems,
  templateDefinitionRequests,
  topologyProblems,
} from "../integration/__tests__/cluster-classes-checks";
import { CAPTURE, fixtureSet, STATES } from "./fixture-sets";

import type { ExpectedClusterClass } from "../integration/__tests__/cluster-class-expectations";
import type { ReadClusterClassRow, ReadTableBoxes } from "../integration/__tests__/cluster-classes-page";
import type { RecordedRequest } from "../integration/__tests__/request-checks";

const { state, namespace, classes } = TOPOLOGY_STATES;

function expectedOf(name: string): ExpectedClusterClass {
  const found = EXPECTED_CLUSTER_CLASSES[state].find((row) => row.name === name);

  if (found === undefined) throw new Error(`No row of ${name}`);
  return found;
}

// The row that a page would show for an expectation.
function readOf(expected: ExpectedClusterClass, change: Partial<ReadClusterClassRow> = {}): ReadClusterClassRow {
  return {
    name: expected.name,
    namespace,
    clusters: expected.clusters,
    clustersIsButton: expected.clusters !== "0",
    infrastructure: expected.infrastructure,
    controlPlane: expected.controlPlane,
    workers: expected.workers,
    activities: expected.activities.map((word) => ({ word, state: "", tone: word === "Unknown" ? "vague" : "info" })),
    health: expected.condition,
    tone: "ok",
    stale: expected.stale ?? false,
    status: expected.status,
    ...change,
  };
}

describe("a row of the list", () => {
  const full = expectedOf(classes.full);

  it("has no problem when it reads as its expectation, for the class of every state", () => {
    for (const row of Object.values(EXPECTED_CLUSTER_CLASSES).flat()) {
      expect(classRowProblems(readOf(row), row), row.name).toEqual([]);
    }
  });

  it.each<[string, Partial<ReadClusterClassRow>, string]>([
    ["the name", { name: "other" }, 'topology-full: the name reads "other", expected "topology-full"'],
    ["the Clusters", { clusters: "1" }, 'topology-full: the Clusters reads "1", expected "2"'],
    ["a count that is no button", { clustersIsButton: false }, 'topology-full: the Clusters "2" is not a button'],
    [
      "the Infrastructure",
      { infrastructure: "N/A" },
      'topology-full: the Infrastructure reads "N/A", expected "DevClusterTemplate"',
    ],
    [
      "the Control plane",
      { controlPlane: "" },
      'topology-full: the Control plane reads "", expected "KubeadmControlPlaneTemplate"',
    ],
    [
      "the Workers",
      { workers: "0" },
      'topology-full: the Workers reads "0", expected "2 MachineDeployment classes, 1 MachinePool class"',
    ],
    ["the Condition", { health: "Degraded" }, 'topology-full: the Condition reads "Degraded", expected "Healthy"'],
    ["the mark stale", { stale: true }, "topology-full: the Condition is marked stale, expected no mark"],
    ["the Status", { status: "N/A" }, 'topology-full: the Status reads "N/A", expected "VariablesReady"'],
    ["the activities", { activities: [] }, 'topology-full: the activities reads "", expected "Idle"'],
  ])("says that %s differs", (_what, change, problem) => {
    expect(classRowProblems(readOf(full, change), full)).toEqual([problem]);
  });

  it("says that a mark is missing, and that a 0 is a button", () => {
    const row = expectedOf(classes.olderGeneration);

    expect(classRowProblems(readOf(row, { stale: false, clustersIsButton: true }), row)).toEqual([
      'topology-older-generation: the Clusters "0" is a button',
      "topology-older-generation: the Condition is not marked stale, expected the mark",
    ]);
  });
});

describe("the rows of the model on objects read back", () => {
  it("count the Clusters of a class among the objects given alone, and read what the page reads for a row", () => {
    const shared = fixtureSet("topology-shared-class");
    const clustersOf = (objects: ReturnType<typeof fixtureSet>) =>
      modelClassRows(objects, CAPTURE).find((row) => row.expected.name === classes.full)?.expected.clusters;

    expect(Object.keys(CLASS_ROW_KINDS)).toEqual(["ClusterClass", "Cluster"]);
    expect(clustersOf(fixtureSet(state))).toBe("1");
    expect(clustersOf([...fixtureSet(state), ...shared])).toBe("2");
  });
});

describe("the tables of a class", () => {
  it("have no problem when each cell reads as its expectation", () => {
    expect(classTablesProblems(structuredClone(EXPECTED_FULL_TABLES), EXPECTED_FULL_TABLES)).toEqual([]);
  });

  it("say a cell that differs, a row that is missing, one that is not expected, one out of its place, and a heading", () => {
    const { variables, patches } = structuredClone(EXPECTED_FULL_TABLES);
    const [first, second, ...others] = variables[""];

    expect(
      classTablesProblems(
        {
          variables: { "": [second, first, ...others.slice(1)], Other: variables.Discovered },
          patches: [{ ...patches[0], Enabled: "always" }, ...patches.slice(1), { ...patches[0], Name: "more" }],
        },
        EXPECTED_FULL_TABLES,
      ),
    ).toEqual([
      'Variables: the headings read ["","Other"], expected ["","Discovered"]',
      "Variables: controlPlanePort is not listed",
      "Variables: nodeProfile is at the place 1, expected at 2",
      "Variables: registryMirror is at the place 2, expected at 1",
      "Patches: more is listed and not expected",
      'Patches: Enabled of node-banner reads "always", expected "conditional"',
    ]);
  });

  it("say a column that is not shown and one that is not expected", () => {
    const { Form: _form, ...row } = EXPECTED_FULL_TABLES.patches[0];

    expect(
      classTablesProblems(
        {
          ...EXPECTED_FULL_TABLES,
          patches: [{ ...row, Description: "text" }, ...EXPECTED_FULL_TABLES.patches.slice(1)],
        } as never,
        EXPECTED_FULL_TABLES,
      ),
    ).toEqual([
      'Patches: Form of node-banner reads undefined, expected "inline"',
      'Patches: Description of node-banner reads "text", expected undefined',
    ]);
  });
});

// The two tables as P16 asks them to be: at 725 px, with the widths that were measured in Freelens as the drawer opens; at
// the widths of the drawer at which the box of the Patches, then that of the Variables, has the width of the floor of its
// table; and at 300 px.
type Read = { width: number; boxes: ReadTableBoxes[] };

function boxesRead(change: (reads: Read[]) => void = () => undefined): Read[] {
  const box = (label: string, boxWidth: number, floor: number, more: Partial<ReadTableBoxes>): ReadTableBoxes => ({
    label,
    boxWidth,
    scrollWidth: Math.max(boxWidth, floor),
    floor,
    widths: {},
    drawerScrolls: false,
    cut: [],
    versionShown: false,
    ...more,
  });
  const variables = (boxWidth: number, definedBy: number, cut: readonly string[] = []) =>
    box("Variables", boxWidth, TABLE_FLOORS.variables, { widths: { "Defined by": definedBy }, cut });
  const patches = (boxWidth: number, appliesTo: number, cut: readonly string[] = []) =>
    box("Patches", boxWidth, TABLE_FLOORS.patches, { widths: { "Applies to": appliesTo }, cut });
  const reads: Read[] = [
    { width: 725, boxes: [variables(661, 218.5), patches(661, 325)] },
    { width: 638, boxes: [variables(574, 168), patches(574, 308, ["Name"])] },
    { width: 477, boxes: [variables(413, 77, ["Name", "Defined by"]), patches(413, 308, ["Name"])] },
    { width: 300, boxes: [variables(236, 77, ["Name", "Defined by"]), patches(236, 308, ["Name"])] },
  ];

  change(reads);
  return reads;
}

function changed(width: number, label: string, change: Partial<ReadTableBoxes>): Read[] {
  return boxesRead((reads) => {
    const boxes = reads.find((read) => read.width === width)?.boxes ?? [];
    const index = boxes.findIndex((box) => box.label === label);

    boxes[index] = { ...boxes[index], ...change };
  });
}

describe("the boxes of the tables of a class (P16)", () => {
  it("have no problem when each step comes in its order, down to the floor under which the box scrolls", () => {
    expect(tableBoxesProblems(boxesRead())).toEqual([]);
  });

  it("have none for a definition that its least column holds, whose text nothing cuts, and for an apiVersion that shows while no Name is cut", () => {
    expect(tableBoxesProblems(changed(477, "Variables", { cut: ["Name"] }))).toEqual([]);
    expect(tableBoxesProblems(changed(725, "Patches", { versionShown: true }))).toEqual([]);
  });

  it("say of no column that it does not give way when the drawer opens with the table at its floor", () => {
    const reads = boxesRead(([first, second, third]) => {
      for (const { boxes } of [first, second]) boxes[0] = { ...third.boxes[0] };
    });

    expect(tableBoxesProblems(reads)).toEqual([]);
  });

  it.each<[string, Read[], string]>([
    [
      "a drawer that scrolls",
      changed(300, "Patches", { drawerScrolls: true }),
      "Patches at 300 px: the drawer scrolls sideways",
    ],
    [
      "a drawer that scrolls, with what is wider than it and its box",
      changed(300, "Patches", {
        drawerScrolls: true,
        pastDrawer: ['div.Table "Name" from 32 to 556 px, 256 px past it'],
      }),
      'Patches at 300 px: the drawer scrolls sideways for div.Table "Name" from 32 to 556 px, 256 px past it',
    ],
    [
      "a floor that is not the measured one",
      changed(300, "Variables", { floor: 420, scrollWidth: 420 }),
      "Variables at 300 px: a floor of 420 px, and 413 px was measured",
    ],
    [
      "a table that scrolls above its floor",
      changed(725, "Variables", { scrollWidth: 720 }),
      "Variables at 725 px: the table scrolls sideways above its floor: a box of 661 px, a floor of 413 px",
    ],
    [
      "a table that scrolls at its floor",
      changed(638, "Patches", { scrollWidth: 576 }),
      "Patches at 638 px: the table scrolls sideways above its floor: a box of 574 px, a floor of 574 px",
    ],
    [
      "a table that does not scroll under its floor",
      changed(300, "Variables", { scrollWidth: 236 }),
      "Variables at 300 px: the table does not scroll sideways under its floor: a box of 236 px, a floor of 413 px",
    ],
    [
      "a word that is never cut",
      changed(300, "Variables", { cut: ["Type"] }),
      "Variables at 300 px: a word of Type is cut",
    ],
    [
      "a line of Applies to that is cut in place of wrapping",
      changed(725, "Patches", { cut: ["Applies to"] }),
      "Patches at 725 px: a word of Applies to is cut",
    ],
    [
      "a Name cut before Defined by gave way",
      changed(725, "Variables", { cut: ["Name"] }),
      "Variables at 725 px: a Name is cut while Defined by has 218.5 px, and 77 px at its least",
    ],
    [
      "a Name of a patch cut before the apiVersion left",
      changed(638, "Patches", { versionShown: true }),
      "Patches at 638 px: a Name is cut while an apiVersion is shown",
    ],
    [
      "a column that does not give way",
      boxesRead((reads) => {
        for (const { boxes } of reads) boxes[0] = { ...boxes[0], widths: { "Defined by": 77 } };
      }),
      "Variables: Defined by does not give way: it has 77 px at every width",
    ],
  ])("say %s", (_what, reads, problem) => {
    expect(tableBoxesProblems(reads)).toEqual([problem]);
  });

  it("say a floor wider than the box that the drawer opens with, a table with no floor, one that a width does not show, and none at all", () => {
    expect(tableBoxesProblems(changed(725, "Variables", { floor: 800, scrollWidth: 800 }))).toContain(
      "Variables at 725 px: the floor is wider than the box: a box of 661 px, a floor of 800 px",
    );
    expect(tableBoxesProblems(changed(725, "Patches", { floor: 0 }))).toContain(
      "Patches at 725 px: the table has no floor",
    );
    expect(tableBoxesProblems(boxesRead((reads) => reads[1].boxes.pop()))).toEqual(["Patches at 638 px: not shown"]);
    expect(tableBoxesProblems([{ width: 725, boxes: [] }])).toEqual(["No table was read"]);
  });
});

describe("the section Topology of a Cluster (P11, P12)", () => {
  const expected = EXPECTED_TOPOLOGIES[state];

  it("has no problem when it reads as its expectation, a row that is absent undefined or left out", () => {
    for (const [each, topology] of Object.entries(EXPECTED_TOPOLOGIES)) {
      expect(topologyProblems(each, { ...topology, classUnread: undefined }, topology)).toEqual([]);
    }
  });

  it("is a problem when the details show none", () => {
    expect(topologyProblems(state, undefined, expected)).toEqual([
      "topology-states: the details show no section Topology",
    ]);
  });

  it("says each row that differs, one that is missing and one that is not expected", () => {
    const { step: _step, ...rows } = expected;

    expect(topologyProblems(state, { ...rows, upgrade: "Upgrading Blocked", classStale: "stale" }, expected)).toEqual([
      'topology-states: upgrade of the section Topology reads "Upgrading Blocked", expected "Upgrading"',
      'topology-states: step of the section Topology reads nothing, expected "control plane at v1.36.4"',
      'topology-states: classStale of the section Topology reads "stale", expected nothing',
    ]);
  });

  it("says a part that is missing, and one whose stage, version or mark differs", () => {
    const [controlPlane, first, second] = expected.parts;
    const parts = [
      { ...controlPlane, stage: undefined },
      { ...first, versions: "v1.36.4" },
      { ...second, marks: [] },
    ];

    expect(topologyProblems(state, { ...expected, parts }, expected)).toEqual([
      "topology-states: the part MachinePool mp-0 is not listed",
      'topology-states: stage of the part KubeadmControlPlane freelens-capi-topology-states-7wq2k reads nothing, expected "at the step v1.36.4"',
      'topology-states: versions of the part MachineDeployment md-0 reads "v1.36.4", expected "wanted v1.36.4, reported v1.35.2: 1, v1.36.4: 1"',
      'topology-states: marks of the part MachineDeployment md-1 reads [], expected ["defer-upgrade"]',
    ]);
  });
});

describe("the details of a ClusterClass that the session reads", () => {
  const expected = { state, namespace, name: "one", sections: ["status", "clusters"], says: { status: ["Healthy"] } };

  it("have no problem when they show the sections and the words expected, whatever else they say", () => {
    expect(classDetailsProblems({ status: "Health Healthy", clusters: "Use it 0" }, expected)).toEqual([]);
  });

  it("are named with a section that is missing, one more, one out of its place, and words that are not there", () => {
    const at = `${namespace}/one`;

    expect(classDetailsProblems({ clusters: "Use it 0" }, expected)).toEqual([
      `${at}: the sections clusters, expected status, clusters`,
      `${at}: status says nothing, expected "Healthy" in it`,
    ]);
    expect(classDetailsProblems({ clusters: "Use it 0", status: "Health Unknown", patches: "None" }, expected)).toEqual(
      [
        `${at}: the sections clusters, status, patches, expected status, clusters`,
        `${at}: status says "Health Unknown", expected "Healthy" in it`,
      ],
    );
    expect(classDetailsProblems({ clusters: "Use it 0", status: "Health Healthy" }, expected)).toEqual([
      `${at}: the sections clusters, status, expected status, clusters`,
    ]);
  });
});

describe("the requests of the page of the ClusterClasses (Safety)", () => {
  const HOST = "https://127.0.0.1:1234/clusters/one";
  const requests = (paths: readonly string[], method = "GET"): RecordedRequest[] =>
    paths.map((path) => ({ method, url: `${HOST}${path}`, at: 1 }));
  const pathsOf = (found: readonly RecordedRequest[]) => found.map(({ url }) => url.slice(HOST.length));

  const TEMPLATES = [
    "/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanetemplates",
    "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/one/kubeadmcontrolplanetemplates?limit=1",
    "/apis/controlplane.cluster.x-k8s.io/v1beta1/namespaces/one/kubeadmcontrolplanetemplates/a",
    "/apis/bootstrap.cluster.x-k8s.io/v1beta2/kubeadmconfigtemplates?watch=1",
    "/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/one/kubeadmconfigtemplates/a",
    "/apis/bootstrap.cluster.x-k8s.io/v1beta1/namespaces/one/kubeadmconfigtemplates",
  ];
  const DEFINITIONS = [
    "/apis/apiextensions.k8s.io/v1/customresourcedefinitions/kubeadmcontrolplanetemplates.controlplane.cluster.x-k8s.io",
    "/apis/apiextensions.k8s.io/v1/customresourcedefinitions/kubeadmconfigtemplates.bootstrap.cluster.x-k8s.io",
  ];
  const DEV_DEFINITION =
    "/apis/apiextensions.k8s.io/v1/customresourcedefinitions/devclustertemplates.infrastructure.cluster.x-k8s.io";
  const OTHERS = [
    "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/one/kubeadmcontrolplanes",
    "/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/one/kubeadmconfigs/a",
    "/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/one/devclustertemplates",
    "/apis/cluster.x-k8s.io/v1beta2/clusterclasses",
    "/apis/apiextensions.k8s.io/v1/customresourcedefinitions?limit=500",
    "/apis/apiextensions.k8s.io/v1/customresourcedefinitions/clusterclasses.cluster.x-k8s.io",
  ];

  it("for the two kubeadm templates are found whatever the verb and the version, in a namespace or over the cluster, with those for their definitions", () => {
    const sent = [...requests(OTHERS), ...requests(TEMPLATES), ...requests(DEFINITIONS), ...requests([DEV_DEFINITION])];

    expect(pathsOf(kubeadmTemplateRequests(sent))).toEqual([...TEMPLATES, ...DEFINITIONS]);
    expect(kubeadmTemplateRequests(requests(TEMPLATES, "PATCH"))).toHaveLength(TEMPLATES.length);
  });

  it("for the definition of a template by its name are found for every provider, never the list of the definitions nor the definition of another kind", () => {
    const sent = [...requests(OTHERS), ...requests(TEMPLATES), ...requests(DEFINITIONS), ...requests([DEV_DEFINITION])];

    expect(pathsOf(templateDefinitionRequests(sent))).toEqual([...DEFINITIONS, DEV_DEFINITION]);
  });

  it("for a definition by its name are found for every kind, never the list of the definitions (P13, case 28)", () => {
    const list = "/apis/apiextensions.k8s.io/v1/customresourcedefinitions";
    const sent = [...requests([...OTHERS, list, `${list}/`]), ...requests(DEFINITIONS), ...requests([DEV_DEFINITION])];

    expect(pathsOf(definitionRequestsByName(sent))).toEqual([
      `${list}/clusterclasses.cluster.x-k8s.io`,
      ...DEFINITIONS,
      DEV_DEFINITION,
    ]);
  });
});

describe("the marked texts", () => {
  it("are those that the files of topology-states carry, each once, and no other set holds one of them", () => {
    const marked = markedTextsOf(fixtureSet(state));

    expect(marked.length).toBeGreaterThan(0);
    expect(new Set(marked).size).toBe(marked.length);
    for (const text of marked) expect(JSON.stringify(fixtureSet(state))).toContain(text);
    // What a schema, a patch and a value hold, each a place of its own ("Safety").
    for (const text of ["never-shown-default", "never-shown-patch-value", "never-shown-variable-value"]) {
      expect(marked).toContain(text);
    }

    // Another set can mark texts of its own, as health-check-states (SPEC-0013, P14) and bootstrap-content (SPEC-0014) do.
    const elsewhere = markedTextsOf(STATES.filter((each) => each !== state).flatMap((each) => fixtureSet(each)));

    expect(elsewhere).toContain("never-shown-limit");
    expect(elsewhere.filter((text) => marked.includes(text))).toEqual([]);
  });
});

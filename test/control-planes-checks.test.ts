// What the session of the control planes decides from what it reads in Freelens, with no app (SPEC-0011, "Tests"; P1, P3,
// P5, P10, P13, "Safety"): each check passes on what the session expects, and says each thing that differs.

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  EXPECTED_CONTROL_PLANE_DETAILS,
  EXPECTED_CONTROL_PLANES,
  namedControlPlane,
} from "../integration/__tests__/control-plane-expectations";
import {
  CONTROL_PLANE_RESOLUTIONS,
  controlPlaneDetailsProblems,
  controlPlaneRowProblems,
  kubeadmConfigurationRequests,
  membersBoxesProblems,
  membersProblems,
  modelControlPlaneRows,
  modelMembers,
  modelMembersLayout,
  templateRequestsNotAllowed,
} from "../integration/__tests__/control-planes-checks";
import { MEMBER_STEPS } from "../src/common/views/member-columns";
import { CAPTURE, fixtureSet, ofKind, STATES } from "./fixture-sets";
import { RESOLVED } from "./view-sources";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ExpectedControlPlane } from "../integration/__tests__/control-plane-expectations";
import type { ReadControlPlaneRow, ReadMember, ReadMembersBoxes } from "../integration/__tests__/control-planes-page";
import type { RecordedRequest } from "../integration/__tests__/request-checks";

const GROUP = "controlplane.cluster.x-k8s.io";
const NAMESPACE = "freelens-capi-healthy";

function expectedOf(state: string): ExpectedControlPlane {
  const [found] = EXPECTED_CONTROL_PLANES[state] ?? [];

  if (found === undefined) throw new Error(`No row of ${state}`);
  return found;
}

const TONES: Readonly<Record<string, string>> = { Unknown: "vague", Paused: "terminated", Deleting: "terminated" };

// The row that a page would show for an expectation.
function readOf(expected: ExpectedControlPlane, change: Partial<ReadControlPlaneRow> = {}): ReadControlPlaneRow {
  return {
    name: expected.name,
    namespace: NAMESPACE,
    cluster: expected.cluster,
    clusterIsLink: true,
    kind: expected.kind,
    replicas: expected.replicas,
    version: expected.version,
    initialized: expected.initialized,
    activities: expected.activities.map((word) => ({
      word,
      state: expected.blocked?.includes(word) ? "Blocked" : "",
      tone: expected.blocked?.includes(word) ? "warning" : (TONES[word] ?? "info"),
    })),
    health: expected.condition,
    tone: "ok",
    stale: expected.stale ?? false,
    status: expected.status,
    ...change,
  };
}

describe("a row of the list", () => {
  const upgrading = expectedOf("upgrading");
  const { name } = upgrading;

  it("has no problem when it reads as its expectation, for the control plane of every state", () => {
    for (const row of Object.values(EXPECTED_CONTROL_PLANES).flat()) {
      expect(controlPlaneRowProblems(readOf(row), row), row.name).toEqual([]);
    }
  });

  it.each<[string, Partial<ReadControlPlaneRow>, string]>([
    ["the name", { name: "other" }, `the name reads "other", expected "${name}"`],
    ["the Cluster", { cluster: "N/A" }, `the Cluster reads "N/A", expected "${upgrading.cluster}"`],
    ["the Kind", { kind: "Other" }, 'the Kind reads "Other", expected "KubeadmControlPlane"'],
    ["the Replicas", { replicas: "9/9" }, `the Replicas reads "9/9", expected "${upgrading.replicas}"`],
    ["the Version", { version: "" }, `the Version reads "", expected "${upgrading.version}"`],
    ["Initialized", { initialized: "No" }, 'Initialized reads "No", expected "Yes"'],
    ["the Condition", { health: "Healthy" }, 'the Condition reads "Healthy", expected "Degraded"'],
    ["the mark stale", { stale: true }, "the Condition is marked stale, expected no mark"],
    ["the Status", { status: "N/A" }, `the Status reads "N/A", expected "${upgrading.status}"`],
    ["the activities", { activities: [] }, `the activities reads "", expected "${upgrading.activities.join(", ")}"`],
  ])("says that %s differs", (_what, change, problem) => {
    expect(controlPlaneRowProblems(readOf(upgrading, change), upgrading)).toEqual([`${name}: ${problem}`]);
  });

  it("says that the mark stale is not there, and that an activity Blocked reads as one that is not", () => {
    const paused = expectedOf("paused");
    const single = expectedOf("control-plane-single");
    const calm = single.activities.map((word) => ({ word, state: "", tone: "info" }));

    expect(controlPlaneRowProblems(readOf(paused, { stale: false }), paused)).toEqual([
      `${paused.name}: the Condition is not marked stale, expected the mark`,
    ]);
    expect(controlPlaneRowProblems(readOf(single, { activities: calm }), single)).toEqual([
      `${single.name}: the activity Remediating is Progressing, expected Blocked`,
      `${single.name}: the activity Remediating is in the tone "info", expected one of warning`,
    ]);
  });
});

// The sets of the fixtures together, as the session reads them.
const EVERY = STATES.flatMap((state) => fixtureSet(state));

describe("the rows of the model", () => {
  it("resolve each kind of control plane as the definitions of the fixtures do", () => {
    const { kubeadmControlPlanes, kamajiControlPlanes } = RESOLVED;

    expect(CONTROL_PLANE_RESOLUTIONS).toEqual({
      KubeadmControlPlane: kubeadmControlPlanes,
      KamajiControlPlane: kamajiControlPlanes,
    });
  });

  it("are one for each control plane of the objects, of every kind of the list, with its namespace", () => {
    const rows = modelControlPlaneRows(EVERY, CAPTURE).map(
      ({ namespace, expected }) => `${namespace}/${expected.name}`,
    );
    const planes = ["KubeadmControlPlane", "KamajiControlPlane"].flatMap((kind) => ofKind(EVERY, kind));

    expect(rows.sort()).toEqual(planes.map(({ metadata }) => `${metadata.namespace}/${metadata.name}`).sort());
  });

  it("follow the objects: a control plane with no Machine left has no activity of one", () => {
    const { name, activities } = expectedOf("provisioning");
    const objects = fixtureSet("provisioning").filter(({ kind }) => kind !== "Machine");
    const row = modelControlPlaneRows(objects, CAPTURE).find(({ expected }) => expected.name === name);

    expect(activities).toContain("Provisioning");
    expect(row?.expected.activities).not.toContain("Provisioning");
  });
});

// The Members of a state as the model gives them, the columns of its table those that the page would draw.
const membersOf = (state: string, objects: readonly KubeObject[] = fixtureSet(state)) =>
  modelMembers(objects, namedControlPlane(state), CAPTURE);

describe("the table of the Members", () => {
  const expected = membersOf("control-plane-remediating");
  const [first, second, third] = expected;
  const changed = (change: Partial<ReadMember>): ReadMember[] => [{ ...first, ...change }, ...expected.slice(1)];

  it("has no problem when it reads as the model gives it, for the control plane of every state", () => {
    const states = STATES.filter((state) => ofKind(fixtureSet(state), "KubeadmControlPlane").length > 0);

    expect(states.length).toBeGreaterThan(1);
    for (const state of states) expect(membersProblems(membersOf(state), membersOf(state)), state).toEqual([]);
    expect(expected).toHaveLength(3);
  });

  it("has the words of its cells: the mark of UpToDate before the version, the state after the activity, a weight and a reason", () => {
    const [single] = membersOf("control-plane-single");

    expect(first.version).toMatch(/^Not up to date v/);
    expect(third.state).toEqual(["Provisioning", "Remediating", "Unhealthy"]);
    expect(third.conditions["API server"]).toEqual({ weight: "Issue", reason: "Failed" });
    expect(single.state).toContain("Remediating Blocked");
    expect(Object.keys(membersOf("control-plane-external-etcd")[0].conditions)).toEqual([
      "API server",
      "Controller manager",
      "Scheduler",
    ]);
  });

  it("gives N/A for a condition that a Machine does not have", () => {
    const objects = structuredClone(fixtureSet("healthy")) as (KubeObject & {
      status?: { conditions?: { type: string }[] };
    })[];

    for (const { kind, status } of objects) {
      if (kind === "Machine" && status?.conditions !== undefined) {
        status.conditions = status.conditions.filter(({ type }) => type !== "SchedulerPodHealthy");
      }
    }
    expect(membersOf("healthy", objects)[0].conditions.Scheduler).toEqual({ weight: undefined, reason: undefined });
    expect(membersProblems(membersOf("healthy"), membersOf("healthy", objects))).toEqual([
      `${membersOf("healthy")[0].name}: Scheduler reads "Ok Running", expected "N/A"`,
    ]);
  });

  it.each<[string, Partial<ReadMember>, string]>([
    ["the version", { version: "v1.0.0" }, `Version reads "v1.0.0", expected "${first.version}"`],
    ["an activity", { state: ["Deleting", "Healthy"] }, 'State reads "Deleting, Healthy", expected "Healthy"'],
    ["the health", { state: ["N/A"] }, 'State reads "N/A", expected "Healthy"'],
    ["the mark stale", { state: ["Healthy", "stale"] }, 'State reads "Healthy, stale", expected "Healthy"'],
    [
      "a weight",
      { conditions: { ...first.conditions, Scheduler: { weight: "Issue", reason: "Running" } } },
      'Scheduler reads "Issue Running", expected "Ok Running"',
    ],
    [
      "a reason",
      { conditions: { ...first.conditions, Scheduler: { weight: "Ok", reason: "Failed" } } },
      'Scheduler reads "Ok Failed", expected "Ok Running"',
    ],
    [
      "a column",
      { conditions: { Scheduler: first.conditions.Scheduler } },
      "the columns Version, State, Scheduler, expected Version, State, API server, Controller manager, Scheduler, etcd Pod, etcd member",
    ],
  ])("says that %s differs", (_what, change, problem) => {
    expect(membersProblems(changed(change), expected)).toEqual([`${first.name}: ${problem}`]);
  });

  it("says that a cell draws the health before what the Machine is doing", () => {
    const healthFirst = { ...third, state: ["Unhealthy", "Provisioning", "Remediating"] };

    expect(membersProblems([first, second, healthFirst], expected)).toEqual([
      `${third.name}: State reads "Unhealthy, Provisioning, Remediating", expected "Provisioning, Remediating, Unhealthy"`,
    ]);
  });

  it("says that a Machine is missing, is one too many or is out of its place", () => {
    expect(membersProblems([first, second], expected).join("\n")).toContain(third.name);
    expect(membersProblems([...expected, { ...first, name: "other" }], expected).join("\n")).toContain("other");
    expect(membersProblems([second, first, third], expected)).not.toEqual([]);
    expect(membersProblems([], expected)).not.toEqual([]);
  });

  it("throws for a control plane that the objects do not hold", () => {
    expect(() => modelMembers(EVERY, { namespace: NAMESPACE, name: "other" }, CAPTURE)).toThrow(
      `The objects hold no control plane ${NAMESPACE}/other`,
    );
  });
});

describe("an input that the context holds back", () => {
  afterEach(() => {
    vi.doUnmock("./provider-sources");
    vi.resetModules();
  });

  // The one input that the context of the checks does not read from the objects: the read of the providers, not ended.
  it("throws in the place of a row, or of a member, computed without it", async () => {
    vi.resetModules();
    vi.doMock("./provider-sources", async (original) => {
      const sources = await original<typeof import("./provider-sources")>();

      return {
        ...sources,
        READ_NO_DEPLOYMENT: sources.providersOf(sources.source("deployments", [], { state: "pending" })),
      };
    });

    const checks = await import("../integration/__tests__/control-planes-checks");
    const plane = namedControlPlane("healthy");
    const [member] = membersOf("healthy");

    expect(() => checks.modelControlPlaneRows(fixtureSet("healthy"), CAPTURE)).toThrow(
      `The context holds back an input of the KubeadmControlPlane ${plane.name}`,
    );
    expect(() => checks.modelMembers(fixtureSet("healthy"), plane, CAPTURE)).toThrow(
      `The context holds back an input of ${member.name}`,
    );
  });
});

// The boxes of the table of a state as a page that draws the layout of the model would have them, at the widths of the
// drawer of the session: the padding of the section takes a few pixels of each.
const PADDING = 24;
const layoutOf = (state: string) => modelMembersLayout(fixtureSet(state), namedControlPlane(state), CAPTURE);

function boxesAt(state: string, width: number, change: Partial<ReadMembersBoxes> = {}) {
  const boxWidth = width - PADDING;
  const { floor, steps, widths } = layoutOf(state)(boxWidth);
  const { machine, version, state: stateWidth, conditions } = widths;
  const titles = [
    "Machine",
    "Version",
    "State",
    "API server",
    "Controller manager",
    "Scheduler",
    "etcd Pod",
    "etcd member",
  ];
  const boxes: ReadMembersBoxes = {
    boxWidth,
    scrollWidth: Math.max(boxWidth, floor),
    floor,
    steps,
    widths: Object.fromEntries(
      [machine, version, stateWidth, ...conditions].map((each, index) => [titles[index], each]),
    ),
    drawerScrolls: false,
    cutMarks: [],
    severalLines: [],
    overlaps: [],
    ...change,
  };

  return { width, boxes };
}

describe("the boxes of the table of the Members", () => {
  const STATE = "machine-states";
  const layoutAt = layoutOf(STATE);
  const { floor } = layoutAt(0);
  const FLOOR = floor + PADDING;
  const WIDTHS = [725, 600, 500, FLOOR, 300];
  const reads = (at?: number, change: Partial<ReadMembersBoxes> = {}) =>
    WIDTHS.map((width) => boxesAt(STATE, width, width === at ? change : {}));

  it("have no problem as the model lays them out, at every width and for every state that the session measures", () => {
    for (const state of ["healthy", STATE, "control-plane-remediating", "topology-pending"]) {
      const atFloor = layoutOf(state)(0).floor + PADDING;
      const widths = [725, 600, 500, atFloor, 300].sort((one, other) => other - one);

      expect(
        membersBoxesProblems(
          widths.map((width) => boxesAt(state, width)),
          layoutOf(state),
        ),
        state,
      ).toEqual([]);
    }
    expect(layoutAt(300 - PADDING).steps).toEqual(MEMBER_STEPS);
    expect(FLOOR).toBeLessThan(500);
  });

  it("have no problem for the mark stale cut once the last step is taken, and one before it", () => {
    const cutMarks = ["machine: stale"];

    expect(membersBoxesProblems(reads(300, { cutMarks }), layoutAt)).toEqual([]);
    expect(membersBoxesProblems(reads(725, { cutMarks }), layoutAt)).toEqual(["at 725 px: machine: stale is cut"]);
  });

  it.each<[string, number, Partial<ReadMembersBoxes>, string]>([
    ["a drawer that scrolls", 500, { drawerScrolls: true }, "the drawer scrolls sideways"],
    ["a table that scrolls above its floor", 600, { scrollWidth: 900 }, "the table scrolls sideways above its floor"],
    [
      "a table that does not scroll under its floor",
      300,
      { scrollWidth: 300 - PADDING },
      "the table does not scroll sideways under its floor",
    ],
    ["a box with no floor", 725, { floor: 0 }, "the table has no floor"],
    ["a floor wider than the box as the drawer opens", 725, { floor: 900 }, "the floor is wider than the box"],
    ["another floor than that of the model", 600, { floor: 100 }, `a floor of 100 px, expected ${floor} px`],
    ["steps out of their order", 500, { steps: ["name"] }, "the steps name, not the first ones of"],
    ["steps given back in a narrower box", 300, { steps: [] }, "the steps none, and "],
    [
      "a table under its floor with a step not taken",
      300,
      { steps: MEMBER_STEPS.slice(0, 3) },
      "under its floor with the steps reasons, version, name alone",
    ],
    ["steps of another width", 725, { steps: [...MEMBER_STEPS] }, "the steps reasons, version, name, health in a box"],
    ["a mark that is cut", 600, { cutMarks: ["machine: Healthy"] }, "machine: Healthy is cut"],
    ["a name whose end is cut", 300, { cutMarks: ["machine: its name"] }, "machine: its name is cut"],
    ["a cell of several lines", 600, { severalLines: ["machine: State"] }, "machine: State on several lines"],
    ["parts that touch", 600, { overlaps: ["machine: State: a over b"] }, "machine: State: a over b"],
  ])("say %s", (_what, at, change, problem) => {
    expect(membersBoxesProblems(reads(at, change), layoutAt).join("\n")).toContain(`at ${at} px: ${problem}`);
  });

  it("say a column narrower than its cells ask for, and one that changes under the floor", () => {
    const narrow = { ...boxesAt(STATE, 725).boxes.widths, State: 10 };
    const wider = { ...boxesAt(STATE, 300).boxes.widths, State: 400 };

    expect(membersBoxesProblems(reads(725, { widths: narrow }), layoutAt).join("\n")).toContain(
      "at 725 px: State has 10 px, and its cells ask for",
    );
    expect(membersBoxesProblems(reads(300, { widths: wider })).join("\n")).toContain(
      "at 300 px: State has 400 px under the floor, and",
    );
  });

  it("say that no table was read", () => {
    expect(membersBoxesProblems([])).toEqual(["No table was read"]);
  });
});

describe("the details of a control plane", () => {
  const expected = {
    ...namedControlPlane("healthy"),
    sections: ["status", "place"],
    says: { status: ["Healthy", "Idle"] },
    never: { place: ["Made from"] },
  };
  const at = `${expected.namespace}/${expected.name}`;
  const read = { status: "Status Healthy Idle", place: "Cluster healthy" };

  it("have no problem when each section says its words and none that it must not", () => {
    expect(controlPlaneDetailsProblems(read, expected)).toEqual([]);
  });

  it("say the sections, the words that are missing and those that must not be there", () => {
    expect(controlPlaneDetailsProblems({ status: read.status }, expected)).toEqual([
      `${at}: the sections status, expected status, place`,
    ]);
    expect(controlPlaneDetailsProblems({ place: read.place, status: read.status }, expected)).toEqual([
      `${at}: the sections place, status, expected status, place`,
    ]);
    expect(controlPlaneDetailsProblems({ ...read, status: "Healthy" }, expected)).toEqual([
      `${at}: status says "Healthy", expected "Idle" in it`,
    ]);
    expect(controlPlaneDetailsProblems({ ...read, place: "Made from x" }, expected)).toEqual([
      `${at}: place says "Made from x", and "Made from" must not be in it`,
    ]);
  });

  it("expect of each control plane at least one thing to say, in sections that it has", () => {
    for (const { state, sections, says, never = {} } of EXPECTED_CONTROL_PLANE_DETAILS) {
      expect(Object.values(says).flat().length, state).toBeGreaterThan(0);
      expect(
        [...Object.keys(says), ...Object.keys(never)].filter((section) => !sections.includes(section)),
        state,
      ).toEqual([]);
    }
  });
});

describe("the requests for the kubeadm configuration outside the tree (Safety)", () => {
  const request = (path: string, method = "GET"): RecordedRequest => ({
    at: 0,
    method,
    url: `https://0123abcd.renderer.freelens.app:9081/api-kube${path}`,
  });
  const BOOTSTRAP = `/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${NAMESPACE}`;
  const DEFINITIONS = "/apis/apiextensions.k8s.io/v1/customresourcedefinitions";

  it("are those for the KubeadmConfigs and those for the KubeadmConfigTemplates, a list, a get, a watch and their definitions", () => {
    const found = ["kubeadmconfigs", "kubeadmconfigtemplates"].flatMap((plural) => [
      request(`${BOOTSTRAP}/${plural}`),
      request(`/apis/bootstrap.cluster.x-k8s.io/v1beta2/${plural}?limit=500`),
      request(`${BOOTSTRAP}/${plural}?watch=1`),
      request(`${BOOTSTRAP}/${plural}/quick-start`),
      request(`${DEFINITIONS}/${plural}.bootstrap.cluster.x-k8s.io`),
    ]);

    expect(kubeadmConfigurationRequests(found)).toEqual(found);
  });

  it("are not those for the control planes and their templates, nor for the list of the definitions", () => {
    expect(
      kubeadmConfigurationRequests([
        request(`/apis/${GROUP}/v1beta2/namespaces/${NAMESPACE}/kubeadmcontrolplanes`),
        request(`/apis/${GROUP}/v1beta2/namespaces/${NAMESPACE}/kubeadmcontrolplanetemplates/quick-start`),
        request(DEFINITIONS),
      ]),
    ).toEqual([]);
  });
});

describe("the requests for the KubeadmControlPlaneTemplates (P13)", () => {
  const FRAME = "https://0123abcd.renderer.freelens.app:9081/api-kube";
  const opened = [{ namespace: NAMESPACE, name: "quick-start-control-plane" }];
  const LIST = `/apis/${GROUP}/v1beta2/namespaces/${NAMESPACE}/kubeadmcontrolplanetemplates`;
  const request = (path: string, method = "GET"): RecordedRequest => ({ at: 0, method, url: `${FRAME}${path}` });

  it("may be the one get of a template that the session opened", () => {
    expect(templateRequestsNotAllowed([request(`${LIST}/quick-start-control-plane`)], opened)).toEqual([]);
  });

  it("may be none of its other forms", () => {
    const refused = [
      request(LIST),
      request(`${LIST}?limit=500`),
      request(`/apis/${GROUP}/v1beta2/kubeadmcontrolplanetemplates`),
      request(`${LIST}?watch=1`),
      request(`${LIST}/quick-start-control-plane?watch=1`),
      request(`${LIST}/quick-start-control-plane`, "PATCH"),
      request(`${LIST}/other`),
      request(`${LIST}/quick-start-control-plane/status`),
      request(LIST.replace(NAMESPACE, "other").concat("/quick-start-control-plane")),
      request(LIST.replace("v1beta2", "v1beta1").concat("/quick-start-control-plane")),
      request(`/apis/apiextensions.k8s.io/v1/customresourcedefinitions/kubeadmcontrolplanetemplates.${GROUP}`),
    ];

    expect(templateRequestsNotAllowed(refused, opened)).toEqual(refused);
  });

  it("are not those of the other kinds, whose names begin as theirs", () => {
    expect(
      templateRequestsNotAllowed(
        [
          request(`/apis/${GROUP}/v1beta2/namespaces/${NAMESPACE}/kubeadmcontrolplanes`),
          request(`/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${NAMESPACE}/kubeadmconfigtemplates`),
        ],
        [],
      ),
    ).toEqual([]);
  });
});

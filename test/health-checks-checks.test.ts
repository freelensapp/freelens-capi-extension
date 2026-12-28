// The checks that the session of the health checks and of the drain rules makes of what it reads in Freelens (SPEC-0013,
// "Tests"), each seen to pass on what is right and to fail on each thing that it compares.

import { describe, expect, it } from "vitest";
import {
  EXPECTED_DRAIN_RULES,
  EXPECTED_HEALTH_CHECK_DETAILS,
  EXPECTED_HEALTH_CHECKS,
} from "../integration/__tests__/health-check-expectations";
import {
  atEveryTime,
  checkDetailsProblems,
  drainRuleRowProblems,
  HEALTH_CHECK_ROW_KINDS,
  healthCheckRequestsNotAllowed,
  healthCheckRowProblems,
  modelFilteredMachines,
  modelHealthCheckRows,
  modelNextLines,
  modelUnderCluster,
  neverShownProblems,
  nextLinesProblems,
} from "../integration/__tests__/health-checks-checks";
import { CAPTURE, fixtureSet, ofKind } from "./fixture-sets";

import type { ReadDrainRuleRow, ReadHealthCheckRow } from "../integration/__tests__/health-checks-page";

const STATE = "health-check-states";
const NAMESPACE = `freelens-capi-${STATE}`;
const SET = fixtureSet(STATE);
const [, bound] = EXPECTED_HEALTH_CHECKS[STATE];
const [, skip] = EXPECTED_DRAIN_RULES[STATE];
const CHECK = `${NAMESPACE}/at-the-bound`;
const RULE = `${NAMESPACE}/20-skip-monitoring`;
const worker = (end: string) => `${NAMESPACE}-workers-${end}`;

const readCheck: ReadHealthCheckRow = {
  name: bound.name,
  namespace: bound.namespace,
  cluster: bound.cluster,
  clusterIsLink: true,
  targets: bound.targets,
  unhealthy: bound.unhealthy,
  remediation: bound.remediation,
  activities: [{ word: "Idle", state: "", tone: "info" }],
  health: bound.condition,
  stale: false,
};

const readRule: ReadDrainRuleRow = { ...skip, deleting: false, opens: `drain-rule:${RULE}` };

describe("the check of a row of the health checks", () => {
  it("finds nothing in the row expected", () => {
    expect(healthCheckRowProblems(readCheck, bound)).toEqual([]);
  });

  it.each<[string, Partial<ReadHealthCheckRow>, string]>([
    ["another check", { name: "other" }, `the address reads "${NAMESPACE}/other", expected "${CHECK}"`],
    ["the Cluster", { cluster: "N/A" }, `the Cluster reads "N/A", expected "${NAMESPACE}"`],
    ["the targets", { targets: "No targets" }, `Targets reads "No targets", expected "${bound.targets}"`],
    ["the unhealthy ones", { unhealthy: "0" }, 'Unhealthy reads "0", expected "1"'],
    ["the number after Allowed", { remediation: "Allowed" }, 'Remediation reads "Allowed", expected "Allowed 0 more"'],
    ["the health", { health: "Healthy" }, 'the Condition reads "Healthy", expected "Degraded"'],
    ["the mark stale", { stale: true }, "the mark stale reads true, expected false"],
    ["the activities", { activities: [] }, 'the activities reads "", expected "Idle"'],
  ])("says that %s differs", (_what, change, problem) => {
    expect(healthCheckRowProblems({ ...readCheck, ...change }, bound)).toContain(`${CHECK}: ${problem}`);
  });

  it("says that a row shows a value that no view may show (P7), beside what differs", () => {
    expect(healthCheckRowProblems({ ...readCheck, targets: "at most never-shown-limit" }, bound)).toEqual([
      `${CHECK}: Targets reads "at most never-shown-limit", expected "${bound.targets}"`,
      expect.stringMatching(/: the row shows a value that no view may show: ".*never-shown-limit/),
    ]);
  });
});

describe("the check of a row of the drain rules", () => {
  it("finds nothing in the row expected of a rule", () => {
    expect(drainRuleRowProblems(readRule, skip)).toEqual([]);
  });

  it.each<[string, Partial<ReadDrainRuleRow>, string]>([
    ["another rule", { namespace: "other" }, `the address reads "other/20-skip-monitoring", expected "${RULE}"`],
    ["the behavior", { behavior: "Drain" }, 'Behavior reads "Drain", expected "Skip"'],
    ["the mark Deleting", { deleting: true }, "the mark Deleting reads true, expected false"],
    ["the order", { order: "0" }, 'Order reads "0", expected "N/A"'],
    ["the Machines", { machines: "Machines" }, `Machines reads "Machines", expected "${skip.machines}"`],
    ["a cell that is no door", { opens: null }, `what Machines opens reads null, expected "drain-rule:${RULE}"`],
    ["the Pods", { pods: "All" }, 'Pods reads "All", expected "1 selector"'],
  ])("says that %s differs", (_what, change, problem) => {
    expect(drainRuleRowProblems({ ...readRule, ...change }, skip)).toEqual([`${RULE}: ${problem}`]);
  });
});

describe("the check of the details", () => {
  const expected = EXPECTED_HEALTH_CHECK_DETAILS.find(({ address }) => address === CHECK);

  if (expected === undefined) throw new Error(`No details of ${CHECK}`);

  const { sections } = expected;
  const read = Object.fromEntries(sections.map((section) => [section, expected.words[section].join(" ")]));

  it("finds nothing in the sections expected, in their order, each with its words", () => {
    expect(checkDetailsProblems(sections, read, expected)).toEqual([]);
  });

  it("says that a section is missing, or out of its place", () => {
    const [first, second, ...others] = sections;

    for (const shown of [sections.slice(1), [second, first, ...others]]) {
      expect(checkDetailsProblems(shown, read, expected)).toEqual([
        `${CHECK}: the sections are ${shown.join(", ")}, expected ${sections.join(", ")}`,
      ]);
    }
  });

  it("says that a section lacks a word, with what it reads", () => {
    const [word] = expected.words.conditions;

    expect(checkDetailsProblems(sections, { ...read, conditions: "None" }, expected)).toEqual([
      `${CHECK}: conditions does not say ${JSON.stringify(word)}, but "None"`,
    ]);
  });

  it("says that a section shows a value that no view may show (P7)", () => {
    const checks = `${read.checks} never-shown: a type`;

    expect(checkDetailsProblems(sections, { ...read, checks }, expected)).toEqual([
      `${CHECK}: checks shows a value that no view may show: ${JSON.stringify(checks)}`,
    ]);
    expect(neverShownProblems("the list", { "the row": "at most 2" })).toEqual([]);
  });
});

describe("the row Next, held to the model at the times around the read", () => {
  const minutes = (count: number) => CAPTURE + count * 60 * 1000;
  const early = modelNextLines(SET, CHECK, CAPTURE);
  const late = modelNextLines(SET, CHECK, minutes(12));

  it("is what the model gives, before its time and after it", () => {
    expect(early).toEqual([`${worker("g5rnd")}, not before <duration>: NodeReady False`]);
    expect(late).toEqual([`${worker("g5rnd")}, due: NodeReady False`]);
  });

  it("is right at either time, whatever its durations, and wrong at none", () => {
    const shown = [`${worker("g5rnd")}, not before 2m59s: NodeReady False`];

    expect(nextLinesProblems(CHECK, shown, [early, late])).toEqual([]);
    expect(nextLinesProblems(CHECK, shown, [late, early])).toEqual([]);
    expect(nextLinesProblems(CHECK, shown, [late, late])).toEqual([
      `${CHECK}: Next shows ${JSON.stringify(early[0])}, expected ${JSON.stringify(late[0])}`,
    ]);
    expect(nextLinesProblems(CHECK, [], [late])).toHaveLength(1);
  });

  it("is said not to be held to anything with no time given", () => {
    expect(atEveryTime([])).toEqual(["no time to hold it to"]);
    expect(atEveryTime([["one"], ["two"]])).toEqual(["one"]);
  });

  it("asks for an object that is there", () => {
    expect(() => modelNextLines(SET, `${NAMESPACE}/gone`, CAPTURE)).toThrow("hold no MachineHealthCheck");
  });
});

describe("what the model gives the filters", () => {
  it("is, under a check, its targets, and under a rule the Machines that it applies to (P8)", () => {
    const targets = ["bk4zt", "c7fpx", "g5rnd"].map(worker);

    expect(modelFilteredMachines(SET, "MachineHealthCheck", CHECK)).toEqual(targets);
    // The Machine that the check skips has the labels that the rule selects.
    expect(modelFilteredMachines(SET, "MachineDrainRule", RULE)).toEqual([...targets, worker("h8wqj")]);
    expect(modelFilteredMachines(SET, "MachineHealthCheck", `${NAMESPACE}/no-targets`)).toEqual([]);
  });

  it("is, under the chip of a Cluster, its checks and the rules that can apply to its Machines (P3)", () => {
    const objects = [...SET, ...fixtureSet("healthy"), ...fixtureSet("no-status")];
    const cluster = `${NAMESPACE}/${NAMESPACE}`;

    for (const kind of ["MachineHealthCheck", "MachineDrainRule"] as const) {
      const own = ofKind(SET, kind).map(({ metadata }) => `${metadata.namespace}/${metadata.name}`);

      expect(own.length).toBeGreaterThan(1);
      expect(modelUnderCluster(objects, kind, cluster)).toEqual(own.sort());
    }
    expect(modelUnderCluster(objects, "MachineDrainRule", "freelens-capi-healthy/freelens-capi-healthy")).toEqual([]);
  });

  it("holds back no input of the rows of a set", () => {
    expect(modelHealthCheckRows(SET, CAPTURE)).toHaveLength(ofKind(SET, "MachineHealthCheck").length);
  });
});

describe("the check of the requests that no view of the two kinds may send (P13)", () => {
  const request = (path: string) => ({ method: "GET", url: `https://host/api-kube${path}`, at: 0 });
  const core = "/apis/cluster.x-k8s.io/v1beta2";

  it.each([
    ["the Secrets of a namespace", "/api/v1/namespaces/one/secrets"],
    ["the Nodes", "/api/v1/nodes?watch=1"],
    ["one Node", "/api/v1/nodes/one"],
    ["the Pods of a namespace", "/api/v1/namespaces/one/pods"],
    ["the Pods of the cluster", "/api/v1/pods"],
    [
      "a remediation template",
      "/apis/infrastructure.example.com/v1beta1/namespaces/one/exampleremediationtemplates/external",
    ],
    ["the requests of a remediation", "/apis/infrastructure.example.com/v1beta1/namespaces/one/exampleremediations"],
    [
      "the definition of a remediation template",
      "/apis/apiextensions.k8s.io/v1/customresourcedefinitions/exampleremediationtemplates.infrastructure.example.com",
    ],
  ])("finds one for %s", (_what, path) => {
    const sent = [request(`${core}/namespaces/one/machines`), request(path)];

    expect(healthCheckRequestsNotAllowed(sent)).toEqual([sent[1]]);
  });

  it("finds none in the lists and the watches of the four kinds, in the events and in the definitions", () => {
    const plurals = Object.values(HEALTH_CHECK_ROW_KINDS).map((resource) => resource.split(".")[0]);

    expect(plurals).toHaveLength(4);
    expect(
      healthCheckRequestsNotAllowed([
        ...plurals.flatMap((plural) => [
          request(`${core}/namespaces/one/${plural}`),
          request(`${core}/namespaces/one/${plural}?watch=1`),
        ]),
        request("/apis/events.k8s.io/v1/namespaces/nodes/events"),
        request("/api/v1/namespaces/pods/events"),
        request("/apis/apiextensions.k8s.io/v1/customresourcedefinitions"),
      ]),
    ).toEqual([]);
  });
});

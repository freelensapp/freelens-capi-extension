import { describe, expect, it } from "vitest";
import { hostObjects, objectsOfStates, sourceOf } from "../../../test/view-sources";
import { parseDetailsAddress } from "./details-address";
import {
  drainRuleAppliesTo,
  drainRuleIsValid,
  drainRulesOfMachine,
  listedDrainRulesOf,
  listedMachinesOfDrainRule,
  machinesOfDrainRule,
  rulesTriedBefore,
} from "./drain-rule-machines";
import { nameOf } from "./objects";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { KubeObjectData } from "../status/index";
import type { ContextIndex } from "./context";

// The cases of SPEC-0013, "Tests", "Unit", for the Machines of a drain rule (F12, P3, P10): each form of its selectors,
// written by hand on two Clusters of one namespace and on one of another, then the rules of `health-check-states`.

type Labels = Record<string, string>;

const NAMESPACE = "team-a";
const FORBIDDEN = { refused: true, message: "forbidden" };
// What Kubernetes refuses: an operator that it does not know.
const REFUSED = { matchExpressions: [{ key: "tier", operator: "Like", values: ["a"] }] };

const objectOf = (kind: string, namespace: string, name: string, labels: Labels | undefined, spec: object) =>
  ({
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind,
    metadata: { namespace, name, labels },
    spec,
  }) as unknown as KubeObjectData;

const clusterOf = (name: string, labels?: Labels, namespace = NAMESPACE) =>
  objectOf("Cluster", namespace, name, labels, {});
const machineOf = (name: string, clusterName: string, labels?: Labels, namespace = NAMESPACE) =>
  objectOf("Machine", namespace, name, labels, { clusterName });
const ruleOf = (name: string, machines?: unknown, pods?: unknown, namespace = NAMESPACE) =>
  objectOf("MachineDrainRule", namespace, name, undefined, { drain: { behavior: "Drain" }, machines, pods });
const labels = (matchLabels: Labels) => ({ matchLabels });

const PROD = clusterOf("prod", { stage: "production" });
const TEST = clusterOf("test", { stage: "test" });
const A = machineOf("a", "prod", { tier: "system" });
const B = machineOf("B", "prod", { tier: "web" });
const C = machineOf("c", "test", { tier: "web" });
// Its Cluster is not in its namespace.
const D = machineOf("d", "gone", { tier: "web" });
const OTHER = machineOf("a", "prod", { tier: "system" }, "team-b");
const ALL = [PROD, TEST, C, B, A, D, OTHER, clusterOf("prod", { stage: "production" }, "team-b")];

function indexOf(objects: readonly KubeObjectData[] = ALL, options: SourceOptions = {}): ContextIndex {
  return sourceOf(hostObjects(objects as readonly object[] as KubeObject[]), options).index();
}

const namesOf = (objects: readonly KubeObjectData[]) => objects.map((object) => nameOf(object));

function machinesOf(rule: KubeObjectData, index = indexOf()): (string | undefined)[] {
  const applied = machinesOfDrainRule(index, rule);

  if (applied.state !== "read") throw new Error(applied.state);
  return namesOf(applied.machines);
}

describe("the Machines that a rule applies to (F12, P10)", () => {
  it.each<[string, unknown, string[]]>([
    ["no entry, every Machine of its namespace, by name in code units", undefined, ["B", "a", "c", "d"]],
    ["an empty list, the same", [], ["B", "a", "c", "d"]],
    ["an entry with neither selector", [{}], ["B", "a", "c", "d"]],
    ["an empty selector, as all", [{ selector: {} }], ["B", "a", "c", "d"]],
    ["the labels of the Machine", [{ selector: labels({ tier: "web" }) }], ["B", "c", "d"]],
    [
      "the labels of its Cluster, never of one not found",
      [{ clusterSelector: labels({ stage: "production" }) }],
      ["B", "a"],
    ],
    [
      "both in one entry",
      [{ selector: labels({ tier: "web" }), clusterSelector: labels({ stage: "production" }) }],
      ["B"],
    ],
    [
      "two entries, of which one matches",
      [{ selector: labels({ tier: "none" }) }, { selector: labels({ tier: "system" }) }],
      ["a"],
    ],
    [
      "two entries, never the Machine of one with the Cluster of the other",
      [
        { selector: labels({ tier: "system" }), clusterSelector: labels({ stage: "test" }) },
        { selector: labels({ tier: "none" }), clusterSelector: labels({ stage: "production" }) },
      ],
      [],
    ],
    ["an empty selector of its Cluster, one not found too", [{ clusterSelector: {} }], ["B", "a", "c", "d"]],
    [
      "a label that its Cluster must not have, never for one not found",
      [{ clusterSelector: { matchExpressions: [{ key: "gone", operator: "DoesNotExist" }] } }],
      ["B", "a", "c"],
    ],
  ])("are, with %s", (_what, machines, expected) => {
    expect(machinesOf(ruleOf("rule", machines))).toEqual(expected);
  });

  it("name each Cluster of those Machines once, by name, one that is not found too", () => {
    expect(machinesOfDrainRule(indexOf(), ruleOf("rule"))).toMatchObject({ clusters: ["gone", "prod", "test"] });
  });

  it.each<[string, KubeObjectData]>([
    ["the selector of the Machines", ruleOf("rule", [{}, { selector: REFUSED }])],
    ["that of the Clusters", ruleOf("rule", [{ clusterSelector: REFUSED }])],
    ["that of the Pods", ruleOf("rule", undefined, [{}, { selector: REFUSED }])],
    ["that of the Namespaces", ruleOf("rule", undefined, [{ namespaceSelector: REFUSED }])],
  ])("are none when Kubernetes refuses %s", (_which, rule) => {
    expect(drainRuleIsValid(rule)).toBe(false);
    expect(machinesOf(rule)).toEqual([]);
  });

  it("accepts a rule with the four selectors", () => {
    const both = { selector: labels({ tier: "web" }) };

    expect(
      drainRuleIsValid(
        ruleOf("rule", [{ ...both, clusterSelector: labels({ a: "b" }) }], [{ ...both, namespaceSelector: {} }]),
      ),
    ).toBe(true);
  });

  it.each<[string, SourceOptions, unknown]>([
    ["load", { pending: ["machines"] }, { state: "pending" }],
    ["load their Clusters", { pending: ["clusters"] }, { state: "pending" }],
    ["were refused", { failures: { machines: [FORBIDDEN, FORBIDDEN] } }, { state: "unread", kind: "machines" }],
    [
      "went without their Clusters",
      { failures: { clusters: [FORBIDDEN, FORBIDDEN] } },
      { state: "unread", kind: "clusters" },
    ],
    [
      "went without their Clusters while they load",
      { pending: ["machines"], failures: { clusters: [FORBIDDEN, FORBIDDEN] } },
      { state: "unread", kind: "clusters" },
    ],
    ["are of a namespace that the filter leaves out", { loaded: ["team-b"] }, { state: "unread", kind: "machines" }],
  ])("are not known while they %s", (_what, options, expected) => {
    expect(machinesOfDrainRule(indexOf(ALL, options), ruleOf("rule"))).toEqual(expected);
  });
});

describe("the Machines that the page of the Machines lists under a rule (P8)", () => {
  const PRODUCTION = { clusterSelector: labels({ stage: "production" }) };
  const WEB = { selector: labels({ tier: "web" }) };
  const REFUSED_CLUSTERS: SourceOptions = { failures: { clusters: [FORBIDDEN, FORBIDDEN] } };
  const listed = (rule: KubeObjectData, options: SourceOptions = {}) => {
    const applied = listedMachinesOfDrainRule(indexOf(ALL, options), rule);

    return applied.state === "read" ? namesOf(applied.machines) : applied;
  };

  it.each<[string, unknown, string[]]>([
    ["with no entry", undefined, ["B", "a", "c", "d"]],
    ["that asks the labels of the Machines alone", [WEB], ["B", "c", "d"]],
    ["with an empty selector of the Clusters", [{ ...WEB, clusterSelector: {} }], ["B", "c", "d"]],
    [
      "that asks a label of a Cluster beside a selector that no Machine has",
      [{ selector: labels({ tier: "none" }), ...PRODUCTION }, { selector: labels({ tier: "system" }) }],
      ["a"],
    ],
    [
      "that asks a label of the Cluster of a Machine that another entry has",
      [{ ...WEB, ...PRODUCTION }, WEB],
      ["B", "c", "d"],
    ],
  ])("are told without the Clusters for a rule %s, refused or still loading", (_what, machines, expected) => {
    const rule = ruleOf("rule", machines);

    for (const options of [{}, REFUSED_CLUSTERS, { pending: ["clusters"] } as SourceOptions]) {
      expect(listed(rule, options)).toEqual(expected);
    }
  });

  it("are not told without the Clusters for a rule that asks the labels of one, nor without the Machines for any", () => {
    for (const machines of [[PRODUCTION], [{ ...WEB, ...PRODUCTION }, { selector: labels({ tier: "system" }) }]]) {
      const rule = ruleOf("rule", machines);

      expect(listed(rule, REFUSED_CLUSTERS)).toEqual({ state: "unread", kind: "clusters" });
      expect(listed(rule, { pending: ["clusters"] })).toEqual({ state: "pending" });
    }
    // The Machines of another namespace ask nothing of the rule, which has none in its own.
    expect(
      listed(ruleOf("rule", [PRODUCTION], undefined, "team-c"), { ...REFUSED_CLUSTERS, loaded: [NAMESPACE, "team-c"] }),
    ).toEqual([]);
    expect(listed(ruleOf("rule"), { pending: ["machines"] })).toEqual({ state: "pending" });
    expect(listed(ruleOf("rule"), { failures: { machines: [FORBIDDEN, FORBIDDEN] } })).toEqual({
      state: "unread",
      kind: "machines",
    });
  });
});

describe("the rules that apply to a Machine (F12)", () => {
  const rules = [
    ruleOf("a"),
    ruleOf("B"),
    ruleOf("c", [{ selector: labels({ tier: "web" }) }]),
    ruleOf("d", undefined, undefined, "team-b"),
  ];

  it("are those of its namespace, by name in code units, the order in which its drain tries them", () => {
    expect(namesOf(drainRulesOfMachine(indexOf(), A, rules))).toEqual(["B", "a"]);
    expect(namesOf(drainRulesOfMachine(indexOf(), C, rules))).toEqual(["B", "a", "c"]);
  });

  it("take the Cluster that it names", () => {
    const rule = ruleOf("rule", [{ clusterSelector: labels({ stage: "test" }) }]);

    expect(namesOf(drainRulesOfMachine(indexOf(), C, [rule]))).toEqual(["rule"]);
    expect(drainRulesOfMachine(indexOf(), A, [rule])).toEqual([]);
    expect(drainRuleAppliesTo(rule, C, TEST)).toBe(true);
    expect(drainRuleAppliesTo(rule, C, undefined)).toBe(false);
  });
});

describe("the rules that the list shows under a Cluster (P3)", () => {
  const rules = [
    ruleOf("every"),
    ruleOf("of-machines", [{ selector: labels({ tier: "no-machine-has-it" }) }]),
    ruleOf("empty", [{ clusterSelector: {} }]),
    ruleOf("production", [
      { clusterSelector: labels({ stage: "none" }) },
      { clusterSelector: labels({ stage: "production" }) },
    ]),
    ruleOf("test", [{ clusterSelector: labels({ stage: "test" }) }]),
    ruleOf("refused", [{ clusterSelector: labels({ stage: "test" }) }], [{ selector: REFUSED }]),
    ruleOf("other-namespace", undefined, undefined, "team-b"),
  ];
  const listed = (value: string | undefined, index = indexOf()) => {
    const { items, state } = listedDrainRulesOf(rules, parseDetailsAddress(value), index);

    return { names: namesOf(items), state };
  };

  it("are every one with no filter, the Clusters read or not, and none for a value that names no Cluster", () => {
    expect(listed("")).toEqual({ names: namesOf(rules), state: "read" });
    expect(listed("", indexOf(ALL, { pending: ["clusters"] })).state).toBe("read");
    expect(listed("prod")).toEqual({ names: [], state: "read" });
  });

  it("are those that can apply to a Machine of it, whatever its Machines are, and each that is not valid", () => {
    expect(listed("team-a/prod")).toEqual({
      names: ["every", "of-machines", "empty", "production", "refused"],
      state: "read",
    });
    expect(listed("team-a/test").names).toEqual(["every", "of-machines", "empty", "test", "refused"]);
  });

  it("read the Clusters alone, and never wait for the Machines", () => {
    expect(listed("team-a/prod", indexOf(ALL, { pending: ["machines"] })).names).toHaveLength(5);
  });

  it("are none, and not known, for a Cluster that is not there, that loads or that was not read", () => {
    expect(listed("team-a/gone")).toEqual({ names: [], state: "missing" });
    expect(listed("team-a/prod", indexOf(ALL, { pending: ["clusters"] }))).toEqual({ names: [], state: "pending" });
    expect(listed("team-a/prod", indexOf(ALL, { failures: { clusters: [FORBIDDEN, FORBIDDEN] } }))).toEqual({
      names: [],
      state: "not-read",
    });
  });
});

describe("the rules tried before a rule (P10, 5)", () => {
  const rule = ruleOf("m", [{ clusterSelector: labels({ stage: "production" }) }]);
  const before = (rules: readonly KubeObjectData[], index = indexOf()) =>
    namesOf(rulesTriedBefore(index, rule, [rule, ...rules]));

  it("are those of a lower name that apply to a Machine that it applies to, by name in code units", () => {
    expect(
      before([
        ruleOf("b"),
        ruleOf("Z", [{ selector: labels({ tier: "web" }) }]),
        // It applies to a Machine that this rule does not apply to.
        ruleOf("a", [{ clusterSelector: labels({ stage: "test" }) }]),
        ruleOf("n"),
        ruleOf("c", undefined, undefined, "team-b"),
      ]),
    ).toEqual(["Z", "b"]);
  });

  it("are none with no other rule, with rules of a higher name alone, and while the Machines are not known", () => {
    expect(before([])).toEqual([]);
    expect(before([ruleOf("n")])).toEqual([]);
    expect(before([ruleOf("b")], indexOf(ALL, { pending: ["machines"] }))).toEqual([]);
  });
});

describe("the rules of health-check-states (P14)", () => {
  const objects = objectsOfStates(["health-check-states"]) as unknown as KubeObjectData[];
  const index = indexOf(objects);
  const machines = objects.filter((object) => object.kind === "Machine");
  const rule = (name: string) => objects.find((each) => each.kind === "MachineDrainRule" && nameOf(each) === name)!;

  it("apply to every Machine, but that of a check to the Machines of the check", () => {
    for (const name of ["10-logging-first", "30-wait-jobs", "40-drain-rest"]) {
      expect(machinesOf(rule(name), index), name).toHaveLength(machines.length);
    }

    const checked = machines.filter((machine) => machine.metadata.labels?.["health-check"] === "at-the-bound");

    expect(checked.length).toBeGreaterThan(0);
    expect(checked.length).toBeLessThan(machines.length);
    expect(machinesOf(rule("20-skip-monitoring"), index).sort()).toEqual(namesOf(checked).sort());
  });
});

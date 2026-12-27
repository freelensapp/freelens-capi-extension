import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { MachineDrainRule } from "./machine-drain-rule-v1beta2";

import type { KubeObjectData } from "../../../common/status/index";
import type { LabelSelector } from "../types";
import type {
  MachineDrainRuleDrainBehavior,
  MachineDrainRuleDrainConfig,
  MachineDrainRuleMachineSelector,
  MachineDrainRulePodSelector,
  MachineDrainRuleSpec,
} from "./machine-drain-rule-v1beta2";

// The cases of SPEC-0013, "Tests", for the model of a MachineDrainRule: its static metadata, and its types, read against
// every rule of the fixtures (core/config/crd/bases/cluster.x-k8s.io_machinedrainrules.yaml), and their fit with the
// input of the status model (SPEC-0003, P16).

// The fields of an interface, checked against it by the type check: every key, with whether the interface requires it.
type FieldsOf<T> = { readonly [K in keyof T]-?: {} extends Pick<T, K> ? "optional" : "required" };

const SPEC: FieldsOf<MachineDrainRuleSpec> = { drain: "required", machines: "optional", pods: "optional" };
const DRAIN: FieldsOf<MachineDrainRuleDrainConfig> = { behavior: "required", order: "optional" };
const MACHINES: FieldsOf<MachineDrainRuleMachineSelector> = { selector: "optional", clusterSelector: "optional" };
const PODS: FieldsOf<MachineDrainRulePodSelector> = { selector: "optional", namespaceSelector: "optional" };
const SELECTOR: FieldsOf<LabelSelector> = { matchLabels: "optional", matchExpressions: "optional" };
const BEHAVIORS: Readonly<Record<MachineDrainRuleDrainBehavior, true>> = {
  Drain: true,
  Skip: true,
  WaitCompleted: true,
};

type Shape = Readonly<Record<string, "optional" | "required">>;

// The fields of an object that the interface does not declare, and those that it requires and the object has not; none
// for an object that is not there.
function misfits(value: object | undefined, shape: Shape): string[] {
  if (value === undefined) return [];
  return [
    ...Object.keys(value).filter((key) => !(key in shape)),
    ...Object.keys(shape).filter((key) => shape[key] === "required" && !(key in value)),
  ];
}

interface Fixture {
  readonly apiVersion: string;
  readonly spec: MachineDrainRuleSpec;
}

const rulesOf = (state: string) => ofKind<Fixture>(fixtureSet(state), "MachineDrainRule");
const HOLDING = STATES.filter((state) => rulesOf(state).length > 0);

describe("the model of a MachineDrainRule at v1beta2", () => {
  it("has the static metadata of the definition, which gives it no short name, and the title of the page (SPEC-0013, P1)", () => {
    expect(MachineDrainRule.kind).toBe("MachineDrainRule");
    expect(MachineDrainRule.namespaced).toBe(true);
    expect(MachineDrainRule.apiBase).toBe("/apis/cluster.x-k8s.io/v1beta2/machinedrainrules");
    expect(MachineDrainRule.crd).toEqual({
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      plural: "machinedrainrules",
      singular: "machinedrainrule",
      shortNames: [],
      title: "Machine Drain Rules",
    });
  });

  it("is read against the rules of two sets at least", () => {
    expect(HOLDING).toEqual(expect.arrayContaining(["health-check-states", "no-status"]));
  });

  it.each(HOLDING)("types every field of the rules of %s, and requires none that one leaves out", (state) => {
    for (const { apiVersion, spec } of rulesOf(state)) {
      const { drain, machines = [], pods = [] } = spec;

      expect(apiVersion).toBe(MachineDrainRule.crd.apiVersions[0]);
      expect(BEHAVIORS[drain.behavior]).toBe(true);
      expect([
        ...misfits(spec, SPEC),
        ...misfits(drain, DRAIN),
        ...machines.flatMap((entry) => [
          ...misfits(entry, MACHINES),
          ...misfits(entry.selector, SELECTOR),
          ...misfits(entry.clusterSelector, SELECTOR),
        ]),
        ...pods.flatMap((entry) => [
          ...misfits(entry, PODS),
          ...misfits(entry.selector, SELECTOR),
          ...misfits(entry.namespaceSelector, SELECTOR),
        ]),
      ]).toEqual([]);
    }
  });

  it("fits the input of the status model, and refuses a rule with no drain or with no behavior", () => {
    const asInput = (rule: MachineDrainRule): Pick<KubeObjectData, "metadata" | "spec"> => rule;
    // @ts-expect-error: a rule says what its drain does (crd, `spec.required`)
    const noDrain: MachineDrainRuleSpec = {};
    // @ts-expect-error: a drain has a behavior (crd, `spec.properties.drain.required`)
    const noBehavior: MachineDrainRuleDrainConfig = { order: 1 };

    expect([typeof asInput, noDrain, noBehavior]).toHaveLength(3);
  });
});

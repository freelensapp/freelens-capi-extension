import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { MachineHealthCheck } from "./machine-health-check-v1beta2";

import type { MachineHealthCheckObject } from "../../../common/status/index";
import type {
  Condition,
  MachineHealthCheckRemediationTemplateReference,
  UnhealthyExpression,
  UnhealthyMachineCondition,
  UnhealthyNodeCondition,
  V1Beta1Condition,
} from "../types";
import type {
  MachineHealthCheckChecks,
  MachineHealthCheckDeprecatedStatus,
  MachineHealthCheckRemediation,
  MachineHealthCheckRemediationTriggerIf,
  MachineHealthCheckSpec,
  MachineHealthCheckStatus,
  MachineHealthCheckV1Beta1DeprecatedStatus,
} from "./machine-health-check-v1beta2";

// The cases of SPEC-0013, "Tests", for the model of a MachineHealthCheck: its static metadata, and its types, read
// against every check of the fixtures (core/config/crd/bases/cluster.x-k8s.io_machinehealthchecks.yaml), and their fit
// with the input of its rule of SPEC-0003.

// The fields of an interface, checked against it by the type check: every key, with whether the interface requires it.
type FieldsOf<T> = { readonly [K in keyof T]-?: {} extends Pick<T, K> ? "optional" : "required" };

const SPEC: FieldsOf<MachineHealthCheckSpec> = {
  clusterName: "required",
  selector: "required",
  checks: "optional",
  remediation: "optional",
};
const CHECKS: FieldsOf<MachineHealthCheckChecks> = {
  nodeStartupTimeoutSeconds: "optional",
  unhealthyNodeConditions: "optional",
  unhealthyMachineConditions: "optional",
  unhealthyExpressions: "optional",
};
const NODE_CONDITION: FieldsOf<UnhealthyNodeCondition> = {
  type: "required",
  status: "required",
  timeoutSeconds: "required",
};
const MACHINE_CONDITION: FieldsOf<UnhealthyMachineCondition> = {
  type: "required",
  status: "required",
  timeoutSeconds: "required",
};
const EXPRESSION: FieldsOf<UnhealthyExpression> = { expression: "required", message: "required" };
const REMEDIATION: FieldsOf<MachineHealthCheckRemediation> = { triggerIf: "optional", templateRef: "optional" };
const TRIGGER: FieldsOf<MachineHealthCheckRemediationTriggerIf> = {
  unhealthyLessThanOrEqualTo: "optional",
  unhealthyInRange: "optional",
};
const TEMPLATE: FieldsOf<MachineHealthCheckRemediationTemplateReference> = {
  kind: "required",
  name: "required",
  apiVersion: "required",
};
const STATUS: FieldsOf<MachineHealthCheckStatus> = {
  conditions: "optional",
  expectedMachines: "optional",
  currentHealthy: "optional",
  remediationsAllowed: "optional",
  observedGeneration: "optional",
  targets: "optional",
  deprecated: "optional",
};
const DEPRECATED: FieldsOf<MachineHealthCheckDeprecatedStatus> = { v1beta1: "optional" };
const V1BETA1: FieldsOf<MachineHealthCheckV1Beta1DeprecatedStatus> = { conditions: "optional" };
const CONDITION: FieldsOf<Condition> = {
  type: "required",
  status: "required",
  observedGeneration: "optional",
  lastTransitionTime: "required",
  reason: "required",
  message: "required",
};
const V1BETA1_CONDITION: FieldsOf<V1Beta1Condition> = {
  type: "required",
  status: "required",
  severity: "optional",
  lastTransitionTime: "required",
  reason: "optional",
  message: "optional",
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
  readonly spec: MachineHealthCheckSpec;
  readonly status?: MachineHealthCheckStatus;
}

const checksOf = (state: string) => ofKind<Fixture>(fixtureSet(state), "MachineHealthCheck");

describe("the model of a MachineHealthCheck at v1beta2", () => {
  it("has the static metadata of the definition, and the title of the page (SPEC-0013, P1)", () => {
    expect(MachineHealthCheck.kind).toBe("MachineHealthCheck");
    expect(MachineHealthCheck.namespaced).toBe(true);
    expect(MachineHealthCheck.apiBase).toBe("/apis/cluster.x-k8s.io/v1beta2/machinehealthchecks");
    expect(MachineHealthCheck.crd).toEqual({
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      plural: "machinehealthchecks",
      singular: "machinehealthcheck",
      shortNames: ["mhc", "mhcs"],
      title: "Machine Health Checks",
    });
  });

  it.each(STATES.filter((state) => checksOf(state).length > 0))(
    "types every field of the checks of %s, and requires none that one leaves out",
    (state) => {
      for (const { apiVersion, spec, status } of checksOf(state)) {
        const { checks, remediation } = spec;
        const each = (values: readonly object[] | undefined, shape: Shape) =>
          (values ?? []).flatMap((value) => misfits(value, shape));

        expect(apiVersion).toBe(MachineHealthCheck.crd.apiVersions[0]);
        expect([
          ...misfits(spec, SPEC),
          ...misfits(checks, CHECKS),
          ...each(checks?.unhealthyNodeConditions, NODE_CONDITION),
          ...each(checks?.unhealthyMachineConditions, MACHINE_CONDITION),
          ...each(checks?.unhealthyExpressions, EXPRESSION),
          ...misfits(remediation, REMEDIATION),
          ...misfits(remediation?.triggerIf, TRIGGER),
          ...misfits(remediation?.templateRef, TEMPLATE),
          ...misfits(status, STATUS),
          ...each(status?.conditions, CONDITION),
          ...misfits(status?.deprecated, DEPRECATED),
          ...misfits(status?.deprecated?.v1beta1, V1BETA1),
          ...each(status?.deprecated?.v1beta1?.conditions, V1BETA1_CONDITION),
        ]).toEqual([]);
      }
    },
  );

  it("fits the input of the status model, and refuses a check that names no Cluster or has no selector", () => {
    const asInput = (check: MachineHealthCheck): MachineHealthCheckObject => check;
    // @ts-expect-error: a check names its Cluster (crd, `spec.required`)
    const noCluster: MachineHealthCheckSpec = { selector: {} };
    // @ts-expect-error: a check has a selector (crd, `spec.required`)
    const noSelector: MachineHealthCheckSpec = { clusterName: "c" };

    expect([typeof asInput, noCluster, noSelector]).toHaveLength(3);
  });
});

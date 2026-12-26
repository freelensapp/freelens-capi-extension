import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { ClusterClass } from "./cluster-class-v1beta2";

import type { ClusterClassObject } from "../../../common/status/index";
import type {
  ClusterAvailabilityGate,
  Condition,
  MachineHealthCheckRemediationTemplateReference,
  MachineReadinessGate,
  MachineTaint,
  ObjectMeta,
  UnhealthyExpression,
  UnhealthyMachineCondition,
  UnhealthyNodeCondition,
  V1Beta1Condition,
} from "../types";
import type {
  ClusterClassDeprecatedStatus,
  ClusterClassSpec,
  ClusterClassStatus,
  ClusterClassTemplate,
  ClusterClassTemplateReference,
  ClusterClassUpgrade,
  ClusterClassUpgradeExternal,
  ClusterClassV1Beta1DeprecatedStatus,
  ControlPlaneClass,
  ControlPlaneClassHealthCheck,
  ControlPlaneClassHealthCheckChecks,
  ControlPlaneClassHealthCheckRemediation,
  ControlPlaneClassHealthCheckRemediationTriggerIf,
  ControlPlaneClassMachineDeletionSpec,
  ControlPlaneClassMachineInfrastructureTemplate,
  ControlPlaneClassNamingSpec,
  InfrastructureClass,
  InfrastructureClassNamingSpec,
  MachineDeploymentClass,
  MachineDeploymentClassBootstrapTemplate,
  MachineDeploymentClassHealthCheck,
  MachineDeploymentClassHealthCheckChecks,
  MachineDeploymentClassHealthCheckRemediation,
  MachineDeploymentClassHealthCheckRemediationTriggerIf,
  MachineDeploymentClassInfrastructureTemplate,
  MachineDeploymentClassMachineDeletionSpec,
  MachineDeploymentClassNamingSpec,
  MachineDeploymentClassRolloutSpec,
  MachineDeploymentClassRolloutStrategy,
  MachineDeploymentClassRolloutStrategyRollingUpdate,
  MachinePoolClass,
  MachinePoolClassBootstrapTemplate,
  MachinePoolClassInfrastructureTemplate,
  MachinePoolClassMachineDeletionSpec,
  MachinePoolClassNamingSpec,
  WorkersClass,
} from "./cluster-class-v1beta2";

// The cases of SPEC-0012, "Tests", "Unit", for the model of a ClusterClass: its static metadata, and its types, written
// from the schema of Cluster API v1.14.4 (core/config/crd/bases/cluster.x-k8s.io_clusterclasses.yaml), read against
// every ClusterClass of the fixtures, the variables and the patches left out on purpose (P1), and their fit with the
// input of the rule of ClusterClass of SPEC-0003.

describe("the model of a ClusterClass at v1beta2", () => {
  it("has the static metadata of the definition, and the title of the page (SPEC-0012, P3)", () => {
    expect(ClusterClass.kind).toBe("ClusterClass");
    expect(ClusterClass.namespaced).toBe(true);
    expect(ClusterClass.apiBase).toBe("/apis/cluster.x-k8s.io/v1beta2/clusterclasses");
    expect(ClusterClass.crd).toEqual({
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      plural: "clusterclasses",
      singular: "clusterclass",
      shortNames: ["cc"],
      title: "Cluster Classes",
    });
  });
});

// The shape of an interface, checked against it by the type check: every key of the interface, each required as the
// interface makes it, and the kind of its value. The test reads the ClusterClasses of the fixtures against it: a field
// that the interface does not declare, a required one missing, or a value of another kind fails it. The same helpers as
// `machine-deployment-v1beta2.test.ts` has.
type Shape =
  | "string"
  | "number"
  | "boolean"
  | "number or percentage"
  | { readonly list: Shape }
  | { readonly map: "string" }
  | { readonly union: readonly string[] }
  | { readonly fields: Readonly<Record<string, { readonly required: boolean; readonly value: Shape }>> };

type Field = { readonly required: boolean; readonly value: Shape };

type ShapeOf<T> = {
  readonly [K in keyof T]-?: { readonly required: {} extends Pick<T, K> ? false : true; readonly value: Shape };
};

function fields<T>(shape: ShapeOf<T>): Shape {
  return { fields: shape as Readonly<Record<string, Field>> };
}

const listOf = (value: Shape): Shape => ({ list: value });
const needed = (value: Shape) => ({ required: true, value }) as const;
const optional = (value: Shape) => ({ required: false, value }) as const;
const STATUS: Shape = { union: ["True", "False", "Unknown"] };
const POLARITY: Shape = { union: ["Positive", "Negative"] };

const reference = fields<ClusterClassTemplateReference>({
  kind: needed("string"),
  name: needed("string"),
  apiVersion: needed("string"),
});
// The inline template of v1.15 (cluster-api-v1.15.1:api/core/v1beta2/clusterclass_types.go:1670-1687), and the two ways
// in which a part of a class has its template.
const inline = fields<ClusterClassTemplate>({ apiVersion: needed("string"), kind: needed("string") });
const template = { templateRef: optional(reference), template: optional(inline) };
const metadata = fields<ObjectMeta>({
  labels: optional({ map: "string" }),
  annotations: optional({ map: "string" }),
});
const taints = listOf(
  fields<MachineTaint>({
    key: needed("string"),
    value: optional("string"),
    effect: needed({ union: ["NoSchedule", "PreferNoSchedule", "NoExecute"] }),
    propagation: needed({ union: ["Always", "OnInitialization"] }),
  }),
);
const readinessGates = listOf(
  fields<MachineReadinessGate>({ conditionType: needed("string"), polarity: optional(POLARITY) }),
);
const nodeConditions = listOf(
  fields<UnhealthyNodeCondition>({
    type: needed("string"),
    status: needed("string"),
    timeoutSeconds: needed("number"),
  }),
);
const machineConditions = listOf(
  fields<UnhealthyMachineCondition>({
    type: needed("string"),
    status: needed(STATUS),
    timeoutSeconds: needed("number"),
  }),
);
// The expressions of v1.15 (cluster-api-v1.15.1:api/core/v1beta2/machinehealthcheck_types.go:283-319).
const expressions = listOf(fields<UnhealthyExpression>({ expression: needed("string"), message: needed("string") }));
const remediationTemplate = fields<MachineHealthCheckRemediationTemplateReference>({
  kind: needed("string"),
  name: needed("string"),
  apiVersion: needed("string"),
});

const infrastructure = fields<InfrastructureClass>({
  ...template,
  naming: optional(fields<InfrastructureClassNamingSpec>({ template: optional("string") })),
});

const controlPlane = fields<ControlPlaneClass>({
  metadata: optional(metadata),
  ...template,
  machineInfrastructure: optional(fields<ControlPlaneClassMachineInfrastructureTemplate>(template)),
  healthCheck: optional(
    fields<ControlPlaneClassHealthCheck>({
      checks: optional(
        fields<ControlPlaneClassHealthCheckChecks>({
          nodeStartupTimeoutSeconds: optional("number"),
          unhealthyNodeConditions: optional(nodeConditions),
          unhealthyMachineConditions: optional(machineConditions),
          unhealthyExpressions: optional(expressions),
        }),
      ),
      remediation: optional(
        fields<ControlPlaneClassHealthCheckRemediation>({
          triggerIf: optional(
            fields<ControlPlaneClassHealthCheckRemediationTriggerIf>({
              unhealthyLessThanOrEqualTo: optional("number or percentage"),
              unhealthyInRange: optional("string"),
            }),
          ),
          templateRef: optional(remediationTemplate),
        }),
      ),
    }),
  ),
  naming: optional(fields<ControlPlaneClassNamingSpec>({ template: optional("string") })),
  deletion: optional(
    fields<ControlPlaneClassMachineDeletionSpec>({
      nodeDrainTimeoutSeconds: optional("number"),
      nodeVolumeDetachTimeoutSeconds: optional("number"),
      nodeDeletionTimeoutSeconds: optional("number"),
    }),
  ),
  taints: optional(taints),
  readinessGates: optional(readinessGates),
});

const deploymentClass = fields<MachineDeploymentClass>({
  metadata: optional(metadata),
  class: needed("string"),
  bootstrap: needed(fields<MachineDeploymentClassBootstrapTemplate>(template)),
  infrastructure: needed(fields<MachineDeploymentClassInfrastructureTemplate>(template)),
  healthCheck: optional(
    fields<MachineDeploymentClassHealthCheck>({
      checks: optional(
        fields<MachineDeploymentClassHealthCheckChecks>({
          nodeStartupTimeoutSeconds: optional("number"),
          unhealthyNodeConditions: optional(nodeConditions),
          unhealthyMachineConditions: optional(machineConditions),
          unhealthyExpressions: optional(expressions),
        }),
      ),
      remediation: optional(
        fields<MachineDeploymentClassHealthCheckRemediation>({
          maxInFlight: optional("number or percentage"),
          triggerIf: optional(
            fields<MachineDeploymentClassHealthCheckRemediationTriggerIf>({
              unhealthyLessThanOrEqualTo: optional("number or percentage"),
              unhealthyInRange: optional("string"),
            }),
          ),
          templateRef: optional(remediationTemplate),
        }),
      ),
    }),
  ),
  failureDomain: optional("string"),
  naming: optional(fields<MachineDeploymentClassNamingSpec>({ template: optional("string") })),
  deletion: optional(
    fields<MachineDeploymentClassMachineDeletionSpec>({
      order: optional({ union: ["Random", "Newest", "Oldest"] }),
      nodeDrainTimeoutSeconds: optional("number"),
      nodeVolumeDetachTimeoutSeconds: optional("number"),
      nodeDeletionTimeoutSeconds: optional("number"),
    }),
  ),
  taints: optional(taints),
  minReadySeconds: optional("number"),
  readinessGates: optional(readinessGates),
  rollout: optional(
    fields<MachineDeploymentClassRolloutSpec>({
      strategy: optional(
        fields<MachineDeploymentClassRolloutStrategy>({
          type: needed({ union: ["RollingUpdate", "OnDelete"] }),
          rollingUpdate: optional(
            fields<MachineDeploymentClassRolloutStrategyRollingUpdate>({
              maxUnavailable: optional("number or percentage"),
              maxSurge: optional("number or percentage"),
            }),
          ),
        }),
      ),
    }),
  ),
});

const poolClass = fields<MachinePoolClass>({
  metadata: optional(metadata),
  class: needed("string"),
  bootstrap: needed(fields<MachinePoolClassBootstrapTemplate>(template)),
  infrastructure: needed(fields<MachinePoolClassInfrastructureTemplate>(template)),
  failureDomains: optional(listOf("string")),
  naming: optional(fields<MachinePoolClassNamingSpec>({ template: optional("string") })),
  deletion: optional(
    fields<MachinePoolClassMachineDeletionSpec>({
      nodeDrainTimeoutSeconds: optional("number"),
      nodeVolumeDetachTimeoutSeconds: optional("number"),
      nodeDeletionTimeoutSeconds: optional("number"),
    }),
  ),
  taints: optional(taints),
  minReadySeconds: optional("number"),
});

// The spec (api/core/v1beta2/clusterclass_types.go:94-154).
const spec = fields<ClusterClassSpec>({
  availabilityGates: optional(
    listOf(fields<ClusterAvailabilityGate>({ conditionType: needed("string"), polarity: optional(POLARITY) })),
  ),
  infrastructure: needed(infrastructure),
  controlPlane: needed(controlPlane),
  workers: optional(
    fields<WorkersClass>({
      machineDeployments: optional(listOf(deploymentClass)),
      machinePools: optional(listOf(poolClass)),
    }),
  ),
  upgrade: optional(
    fields<ClusterClassUpgrade>({
      external: optional(fields<ClusterClassUpgradeExternal>({ generateUpgradePlanExtension: optional("string") })),
    }),
  ),
  kubernetesVersions: optional(listOf("string")),
});

// The status (api/core/v1beta2/clusterclass_types.go:1613-1654).
const status = fields<ClusterClassStatus>({
  conditions: optional(
    listOf(
      fields<Condition>({
        type: needed("string"),
        status: needed(STATUS),
        observedGeneration: optional("number"),
        lastTransitionTime: needed("string"),
        reason: needed("string"),
        message: needed("string"),
      }),
    ),
  ),
  observedGeneration: optional("number"),
  deprecated: optional(
    fields<ClusterClassDeprecatedStatus>({
      v1beta1: optional(
        fields<ClusterClassV1Beta1DeprecatedStatus>({
          conditions: optional(
            listOf(
              fields<V1Beta1Condition>({
                type: needed("string"),
                status: needed("string"),
                severity: optional("string"),
                lastTransitionTime: needed("string"),
                reason: optional("string"),
                message: optional("string"),
              }),
            ),
          ),
        }),
      ),
    }),
  ),
});

// What of a value does not fit a shape, by its path.
function misfits(value: unknown, shape: Shape, path: string): string[] {
  if (shape === "string" || shape === "number" || shape === "boolean") {
    return typeof value === shape ? [] : [`${path}: ${typeof value}, not ${shape}`];
  }
  if (shape === "number or percentage") {
    return typeof value === "number" || (typeof value === "string" && /^\d+%$/.test(value))
      ? []
      : [`${path}: ${String(value)}, not a number or a percentage`];
  }
  if ("union" in shape)
    return shape.union.includes(value as string) ? [] : [`${path}: ${String(value)} is not in the union`];
  if ("list" in shape) {
    return Array.isArray(value)
      ? value.flatMap((item, index) => misfits(item, shape.list, `${path}[${index}]`))
      : [`${path}: not a list`];
  }

  if (typeof value !== "object" || value === null || Array.isArray(value)) return [`${path}: not an object`];
  const record = value as Record<string, unknown>;

  if ("map" in shape) return Object.entries(record).flatMap(([key, item]) => misfits(item, "string", `${path}.${key}`));

  return [
    ...Object.keys(record)
      .filter((key) => !(key in shape.fields))
      .map((key) => `${path}.${key}: not declared`),
    ...Object.entries(shape.fields).flatMap(([key, field]) =>
      record[key] === undefined
        ? field.required
          ? [`${path}.${key}: required and missing`]
          : []
        : misfits(record[key], field.value, `${path}.${key}`),
    ),
  ];
}

type Fixture = {
  apiVersion: string;
  metadata: { name: string };
  spec: ClusterClassSpec;
  status?: ClusterClassStatus;
};

// The lists that the types leave out on purpose (SPEC-0012, P1): what they hold is typed nowhere, and what else of a
// class the types do not declare is a misfit.
const NOT_TYPED = { spec: ["patches", "variables"], status: ["variables"] };

function without(value: object, names: readonly string[]): object {
  return Object.fromEntries(Object.entries(value).filter(([key]) => !names.includes(key)));
}

function misfitsOf(clusterClass: Fixture): string[] {
  return [
    ...misfits(without(clusterClass.spec, NOT_TYPED.spec), spec, "spec"),
    ...(clusterClass.status === undefined
      ? []
      : misfits(without(clusterClass.status, NOT_TYPED.status), status, "status")),
  ];
}

function classOf(state: string, name: string): Fixture {
  const found = ofKind<Fixture>(fixtureSet(state), "ClusterClass").find((item) => item.metadata.name === name);

  if (found === undefined) throw new Error(`no ClusterClass ${name} in ${state}`);
  return found;
}

const TEMPLATE = { apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2", kind: "DevClusterTemplate", name: "t" };
const PART = { templateRef: TEMPLATE };

describe("the types of a ClusterClass", () => {
  // The sets that hold the kind alone, so that no case passes with nothing read.
  it.each(STATES.filter((state) => ofKind(fixtureSet(state), "ClusterClass").length > 0))(
    "fit every ClusterClass of %s, read at v1beta2, but for what P1 leaves out: no field undeclared, no required one missing",
    (state) => {
      for (const clusterClass of ofKind<Fixture>(fixtureSet(state), "ClusterClass")) {
        expect(clusterClass.apiVersion).toBe("cluster.x-k8s.io/v1beta2");
        expect(misfitsOf(clusterClass)).toEqual([]);
      }
    },
  );

  it("read every field that the class with every field sets, as typed (SPEC-0012, The model of a ClusterClass)", () => {
    const full = classOf("topology-states", "topology-full");
    const { availabilityGates, infrastructure: cluster, controlPlane: plane, workers, upgrade } = full.spec;
    const [first, second] = workers?.machineDeployments ?? [];
    const [pool] = workers?.machinePools ?? [];

    expect(full.spec.kubernetesVersions).toEqual(["v1.35.2", "v1.36.4", "v1.37.0"]);
    expect(upgrade?.external?.generateUpgradePlanExtension).toBe("generate-upgrade-plan.test-environment");
    expect(availabilityGates).toEqual([{ conditionType: "example.com/BackupsReady", polarity: "Positive" }]);
    expect(cluster.templateRef?.name).toBe("topology-full-cluster");
    expect(cluster.naming?.template).toBe("{{ .cluster.name }}-{{ .random }}");
    expect(plane.templateRef?.apiVersion).toBe("controlplane.cluster.x-k8s.io/v1beta2");
    expect(plane.machineInfrastructure?.templateRef?.kind).toBe("DevMachineTemplate");
    expect(plane.healthCheck?.remediation?.triggerIf?.unhealthyLessThanOrEqualTo).toBe(1);
    expect(plane.deletion?.nodeDrainTimeoutSeconds).toBe(600);
    expect([first.class, second.class, pool.class]).toEqual(["default-worker", "batch-worker", "default-worker"]);
    expect([first.healthCheck?.remediation?.maxInFlight, second.healthCheck?.remediation?.maxInFlight]).toEqual([
      1,
      "20%",
    ]);
    expect(second.healthCheck?.remediation?.triggerIf?.unhealthyInRange).toBe("[0-2]");
    expect(second.healthCheck?.remediation?.templateRef?.kind).toBe("RebootRemediationTemplate");
    expect([first.deletion?.order, second.deletion?.order]).toEqual(["Oldest", "Newest"]);
    expect([first.rollout?.strategy, second.rollout?.strategy]).toEqual([
      { type: "RollingUpdate", rollingUpdate: { maxSurge: 1, maxUnavailable: 0 } },
      { type: "OnDelete" },
    ]);
    expect([first.failureDomain, pool.failureDomains]).toEqual(["fd6", ["fd6", "fd7"]]);
    expect(pool.taints).toEqual([
      { effect: "PreferNoSchedule", key: "example.com/pool", propagation: "Always", value: "shared" },
    ]);
    expect(full.status?.conditions?.map(({ type }) => type)).toEqual([
      "RefVersionsUpToDate",
      "VariablesReady",
      "Paused",
    ]);
    expect(full.status?.deprecated?.v1beta1?.conditions?.map(({ type }) => type)).toEqual([
      "RefVersionsUpToDate",
      "VariablesReconciled",
    ]);
  });

  it("read what v1.15 adds to a class: the expressions of its health checks, and an inline template, its kind and its version alone, in the place of a reference", () => {
    const quickStart = ofKind<Fixture>(fixtureSet("machine-pools"), "ClusterClass")[0].spec;
    const checks = [quickStart.controlPlane, ...(quickStart.workers?.machineDeployments ?? [])].map(
      ({ healthCheck }) => healthCheck?.checks,
    );

    expect(checks.map((check) => check?.unhealthyExpressions?.map(({ message }) => message))).toEqual([
      ["Node is unhealthy", "Machine is unhealthy"],
      undefined,
    ]);

    // Every part of a class that has a template, in the one form and in the other.
    const classWith = (part: Pick<InfrastructureClass, "template" | "templateRef">): ClusterClassSpec => ({
      infrastructure: part,
      controlPlane: { ...part, machineInfrastructure: part },
      workers: {
        machineDeployments: [{ class: "a", bootstrap: part, infrastructure: part }],
        machinePools: [{ class: "a", bootstrap: part, infrastructure: part }],
      },
    });
    const { name, ...minimal } = TEMPLATE;

    expect(misfits(classWith(PART), spec, "spec")).toEqual([]);
    expect(misfits(classWith({ template: minimal }), spec, "spec")).toEqual([]);
    expect(misfits(classWith({ template: { ...minimal, name } as ClusterClassTemplate }), spec, "spec")).toHaveLength(
      7,
    );
  });

  it("reads a field that the types do not declare, a required one missing, and a value of another kind as misfits", () => {
    expect(misfits({ infrastructure: PART, controlPlane: PART, extra: 1 }, spec, "spec")).toEqual([
      "spec.extra: not declared",
    ]);
    expect(
      misfits(
        {
          infrastructure: { templateRef: { kind: "K", name: "n" } },
          workers: {
            machineDeployments: [
              { class: "a", bootstrap: PART, infrastructure: PART, rollout: { strategy: { type: "Recreate" } } },
            ],
            machinePools: [{ bootstrap: PART, infrastructure: PART, minReadySeconds: "5" }],
          },
          kubernetesVersions: [1],
        },
        spec,
        "spec",
      ),
    ).toEqual([
      "spec.infrastructure.templateRef.apiVersion: required and missing",
      "spec.controlPlane: required and missing",
      "spec.workers.machineDeployments[0].rollout.strategy.type: Recreate is not in the union",
      "spec.workers.machinePools[0].class: required and missing",
      "spec.workers.machinePools[0].minReadySeconds: string, not number",
      "spec.kubernetesVersions[0]: number, not string",
    ]);
    expect(misfits({ phase: "Ready", observedGeneration: "1" }, status, "status")).toEqual([
      "status.phase: not declared",
      "status.observedGeneration: string, not number",
    ]);
  });

  it("type neither the variables nor the patches of a class, nor the variables of its status, whose names one function of the views reads (SPEC-0012, P1; SPEC-0005, the note on their names)", () => {
    // @ts-expect-error: the variables of a class, whose schemas a value follows, are not typed
    const variables: ClusterClass["spec"]["variables"] = undefined;
    // @ts-expect-error: nor are its patches, which write values into its templates
    const patches: ClusterClass["spec"]["patches"] = undefined;
    // @ts-expect-error: nor are the variables of its status, with the schemas that the patches define
    const resolved: ClusterClassStatus["variables"] = undefined;

    expect([variables, patches, resolved]).toEqual([undefined, undefined, undefined]);
    // The class with every field sets the three, which the reading of the fixtures leaves out by their names alone.
    expect(misfits(classOf("topology-states", "topology-full").spec, spec, "spec")).toEqual([
      "spec.patches: not declared",
      "spec.variables: not declared",
    ]);
  });

  it("fit the input of the rule of ClusterClass of SPEC-0003, and refuse what the schema requires missing", () => {
    const asInput = (clusterClass: ClusterClass): ClusterClassObject => clusterClass;
    const asSpec = (value: ClusterClassSpec): ClusterClassObject["spec"] => value;
    const asStatus = (value: ClusterClassStatus): NonNullable<ClusterClassObject["status"]> => value;

    expect([asInput, asSpec, asStatus].every((fit) => typeof fit === "function")).toBe(true);

    // @ts-expect-error: a class has an infrastructure (crd, `spec.required`)
    const noInfrastructure: ClusterClassSpec = { controlPlane: PART };
    // @ts-expect-error: a class has a control plane (crd, `spec.required`)
    const noControlPlane: ClusterClassSpec = { infrastructure: PART };
    // @ts-expect-error: a reference to a template names its version (clusterclass_types.go:1559-1582)
    const noVersion: ClusterClassTemplateReference = { kind: "K", name: "n" };
    // @ts-expect-error: a class of MachineDeployments has a name (crd, `workers.machineDeployments.items.required`)
    const noClass: MachineDeploymentClass = { bootstrap: PART, infrastructure: PART };
    // @ts-expect-error: a class of MachinePools has a bootstrap (crd, `workers.machinePools.items.required`)
    const noBootstrap: MachinePoolClass = { class: "a", infrastructure: PART };
    // @ts-expect-error: a strategy names its type (crd, `rollout.strategy.required`)
    const noType: MachineDeploymentClassRolloutStrategy = { rollingUpdate: { maxSurge: 1 } };
    // @ts-expect-error: a class of MachinePools has no health check (clusterclass_types.go:770-880)
    const noHealthCheck: MachinePoolClass = { class: "a", bootstrap: PART, infrastructure: PART, healthCheck: {} };
    // The smallest spec and the smallest status of the schema.
    const bare: [ClusterClassSpec, ClusterClassStatus] = [{ infrastructure: PART, controlPlane: PART }, {}];

    expect([
      noInfrastructure,
      noControlPlane,
      noVersion,
      noClass,
      noBootstrap,
      noType,
      noHealthCheck,
      bare,
    ]).toHaveLength(8);
  });
});

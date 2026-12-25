import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { MachineDeployment } from "./machine-deployment-v1beta2";

import type { MachineDeploymentObject } from "../../../common/status/index";
import type {
  Condition,
  LabelSelector,
  LabelSelectorRequirement,
  MachineNamingSpec,
  StatusVersion,
  V1Beta1Condition,
} from "../types";
import type {
  MachineDeploymentDeletionSpec,
  MachineDeploymentDeprecatedStatus,
  MachineDeploymentRemediationSpec,
  MachineDeploymentRolloutSpec,
  MachineDeploymentRolloutStrategy,
  MachineDeploymentRolloutStrategyRollingUpdate,
  MachineDeploymentSpec,
  MachineDeploymentStatus,
  MachineDeploymentV1Beta1DeprecatedStatus,
} from "./machine-deployment-v1beta2";

// The cases of SPEC-0009, "Tests", "Unit", for the model of a MachineDeployment: its static metadata, and its types,
// written from the schema of Cluster API v1.14.4 (core/config/crd/bases/cluster.x-k8s.io_machinedeployments.yaml), read
// against every MachineDeployment of the fixtures, and their fit with the input of the rule of MachineDeployment of
// SPEC-0003.

describe("the model of a MachineDeployment at v1beta2", () => {
  it("has the static metadata of the definition, and the title of the page (SPEC-0009, The pages and their sidebar entries)", () => {
    expect(MachineDeployment.kind).toBe("MachineDeployment");
    expect(MachineDeployment.namespaced).toBe(true);
    expect(MachineDeployment.apiBase).toBe("/apis/cluster.x-k8s.io/v1beta2/machinedeployments");
    expect(MachineDeployment.crd).toEqual({
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      plural: "machinedeployments",
      singular: "machinedeployment",
      shortNames: ["md"],
      title: "Machine Deployments",
    });
  });
});

// The shape of an interface, checked against it by the type check: every key of the interface, each required as the
// interface makes it, and the kind of its value. The test reads the MachineDeployments of the fixtures against it: a
// field that the interface does not declare, a required one missing, or a value of another kind fails it. The same
// helpers as `machine-v1beta2.test.ts` and `machine-pool-v1beta2.test.ts` have, with a number or a percentage, and an
// object that another test reads.
type Shape =
  | "string"
  | "number"
  | "boolean"
  | "number or percentage"
  // An object that another test reads whole.
  | "object"
  | { readonly list: Shape }
  | { readonly map: "string" }
  | { readonly union: readonly string[] }
  | { readonly fields: Readonly<Record<string, { readonly required: boolean; readonly value: Shape }>> };

type ShapeOf<T> = {
  readonly [K in keyof T]-?: { readonly required: {} extends Pick<T, K> ? false : true; readonly value: Shape };
};

function fields<T>(shape: ShapeOf<T>): Shape {
  return { fields: shape as Readonly<Record<string, { readonly required: boolean; readonly value: Shape }>> };
}

const listOf = (value: Shape): Shape => ({ list: value });
const STATUS: Shape = { union: ["True", "False", "Unknown"] };

// The spec (api/core/v1beta2/machinedeployment_types.go:236-420). Its template is `MachineTemplateSpec`, the one of a
// MachinePool, whose test reads the template of every MachineDeployment of the fixtures against it.
const spec = fields<MachineDeploymentSpec>({
  clusterName: { required: true, value: "string" },
  replicas: { required: false, value: "number" },
  rollout: {
    required: false,
    value: fields<MachineDeploymentRolloutSpec>({
      after: { required: false, value: "string" },
      strategy: {
        required: false,
        value: fields<MachineDeploymentRolloutStrategy>({
          type: { required: true, value: { union: ["RollingUpdate", "OnDelete"] } },
          rollingUpdate: {
            required: false,
            value: fields<MachineDeploymentRolloutStrategyRollingUpdate>({
              maxUnavailable: { required: false, value: "number or percentage" },
              maxSurge: { required: false, value: "number or percentage" },
            }),
          },
        }),
      },
    }),
  },
  selector: {
    required: true,
    value: fields<LabelSelector>({
      matchLabels: { required: false, value: { map: "string" } },
      matchExpressions: {
        required: false,
        value: listOf(
          fields<LabelSelectorRequirement>({
            key: { required: true, value: "string" },
            operator: { required: true, value: "string" },
            values: { required: false, value: listOf("string") },
          }),
        ),
      },
    }),
  },
  template: { required: true, value: "object" },
  machineNaming: {
    required: false,
    value: fields<MachineNamingSpec>({ template: { required: false, value: "string" } }),
  },
  remediation: {
    required: false,
    value: fields<MachineDeploymentRemediationSpec>({
      maxInFlight: { required: false, value: "number or percentage" },
    }),
  },
  deletion: {
    required: false,
    value: fields<MachineDeploymentDeletionSpec>({
      order: { required: false, value: { union: ["Random", "Newest", "Oldest"] } },
    }),
  },
  paused: { required: false, value: "boolean" },
});

// The status (api/core/v1beta2/machinedeployment_types.go:424-556; api/core/v1beta2/common_types.go:271-282).
const status = fields<MachineDeploymentStatus>({
  conditions: {
    required: false,
    value: listOf(
      fields<Condition>({
        type: { required: true, value: "string" },
        status: { required: true, value: STATUS },
        observedGeneration: { required: false, value: "number" },
        lastTransitionTime: { required: true, value: "string" },
        reason: { required: true, value: "string" },
        message: { required: true, value: "string" },
      }),
    ),
  },
  observedGeneration: { required: false, value: "number" },
  selector: { required: false, value: "string" },
  replicas: { required: false, value: "number" },
  readyReplicas: { required: false, value: "number" },
  availableReplicas: { required: false, value: "number" },
  upToDateReplicas: { required: false, value: "number" },
  versions: {
    required: false,
    value: listOf(
      fields<StatusVersion>({
        version: { required: true, value: "string" },
        replicas: { required: false, value: "number" },
      }),
    ),
  },
  phase: { required: false, value: { union: ["ScalingUp", "ScalingDown", "Running", "Failed", "Unknown"] } },
  deprecated: {
    required: false,
    value: fields<MachineDeploymentDeprecatedStatus>({
      v1beta1: {
        required: false,
        value: fields<MachineDeploymentV1Beta1DeprecatedStatus>({
          conditions: {
            required: false,
            value: listOf(
              fields<V1Beta1Condition>({
                type: { required: true, value: "string" },
                status: { required: true, value: "string" },
                severity: { required: false, value: "string" },
                lastTransitionTime: { required: true, value: "string" },
                reason: { required: false, value: "string" },
                message: { required: false, value: "string" },
              }),
            ),
          },
          updatedReplicas: { required: false, value: "number" },
          readyReplicas: { required: false, value: "number" },
          availableReplicas: { required: false, value: "number" },
          unavailableReplicas: { required: false, value: "number" },
        }),
      },
    }),
  },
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
  if (typeof shape !== "string" && "union" in shape)
    return shape.union.includes(value as string) ? [] : [`${path}: ${String(value)} is not in the union`];
  if (typeof shape !== "string" && "list" in shape) {
    return Array.isArray(value)
      ? value.flatMap((item, index) => misfits(item, shape.list, `${path}[${index}]`))
      : [`${path}: not a list`];
  }

  if (typeof value !== "object" || value === null || Array.isArray(value)) return [`${path}: not an object`];
  if (shape === "object") return [];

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
  spec: MachineDeploymentSpec;
  status?: MachineDeploymentStatus;
};

function deploymentOf(state: string, name = ""): Fixture {
  const found = ofKind<Fixture>(fixtureSet(state), "MachineDeployment").find((item) =>
    item.metadata.name.endsWith(name),
  );

  if (found === undefined) throw new Error(`no MachineDeployment ${name} in ${state}`);
  return found;
}

const TEMPLATE = {
  spec: {
    clusterName: "c",
    bootstrap: {},
    infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachineTemplate", name: "t" },
  },
};

describe("the types of a MachineDeployment", () => {
  // The sets that hold the kind alone, so that no case passes with nothing read.
  it.each(STATES.filter((state) => ofKind(fixtureSet(state), "MachineDeployment").length > 0))(
    "fit every MachineDeployment of %s, read at v1beta2: no field undeclared, no required one missing",
    (state) => {
      for (const deployment of ofKind<Fixture>(fixtureSet(state), "MachineDeployment")) {
        expect(deployment.apiVersion).toBe("cluster.x-k8s.io/v1beta2");
        expect([
          ...misfits(deployment.spec, spec, "spec"),
          ...(deployment.status === undefined ? [] : misfits(deployment.status, status, "status")),
        ]).toEqual([]);
      }
    },
  );

  it("read the rollout, the remediation and the pause of the fixtures as typed, a percentage as written", () => {
    // The sets that hold what the case reads: a rollout by a time, and the three of `rollout-states`.
    const rolling: MachineDeploymentRolloutSpec | undefined = deploymentOf("rolling-out").spec.rollout;
    const onDelete: MachineDeploymentRolloutSpec | undefined = deploymentOf("rollout-states", "-on-delete").spec
      .rollout;
    const percentages = deploymentOf("rollout-states", "-percentages").spec;
    const paused: boolean | undefined = deploymentOf("rollout-states", "-paused").spec.paused;

    expect(rolling).toEqual({
      after: "2025-12-31T23:59:38Z",
      strategy: { type: "RollingUpdate", rollingUpdate: { maxSurge: 1, maxUnavailable: 0 } },
    });
    expect(onDelete?.strategy).toEqual({ type: "OnDelete" });
    expect(percentages.rollout?.strategy?.rollingUpdate).toEqual({ maxSurge: "25%", maxUnavailable: "25%" });
    expect(percentages.remediation?.maxInFlight).toBe("20%");
    expect(paused).toBe(true);
    expect(percentages.paused).toBeUndefined();
  });

  it("read the status of the fixtures as typed: the counters, the versions, the selector, the phase and the deprecated block, which holds no failure", () => {
    const { status: read } = deploymentOf("rolling-out");
    const deprecated = read?.deprecated?.v1beta1;

    expect([read?.replicas, read?.readyReplicas, read?.availableReplicas, read?.upToDateReplicas]).toEqual([
      3, 2, 2, 1,
    ]);
    expect(read?.versions).toEqual([{ replicas: 3, version: "v1.37.0" }]);
    expect(read?.selector).toMatch(/^cluster\.x-k8s\.io\/cluster-name=freelens-capi-rolling-out,/);
    expect([read?.phase, read?.observedGeneration]).toEqual(["ScalingDown", 1]);
    expect(deprecated?.conditions?.map((item) => item.type)).toEqual(["Ready", "Available", "MachineSetReady"]);
    expect([
      deprecated?.updatedReplicas,
      deprecated?.readyReplicas,
      deprecated?.availableReplicas,
      deprecated?.unavailableReplicas,
    ]).toEqual([1, 2, 2, 1]);
    // The one MachineDeployment with no status.
    expect(deploymentOf("no-status").status).toBeUndefined();
  });

  it("reads a field that the types do not declare, a required one missing, and a value of another kind as misfits", () => {
    expect(misfits({ clusterName: "c", selector: {}, template: TEMPLATE, extra: 1 }, spec, "spec")).toEqual([
      "spec.extra: not declared",
    ]);
    expect(
      misfits(
        {
          selector: { matchLabels: { a: 1 }, matchExpressions: [{ key: "k" }] },
          rollout: { strategy: { type: "Recreate", rollingUpdate: { maxSurge: "many" } } },
          deletion: { order: "First" },
          paused: "yes",
        },
        spec,
        "spec",
      ),
    ).toEqual([
      "spec.clusterName: required and missing",
      "spec.rollout.strategy.type: Recreate is not in the union",
      "spec.rollout.strategy.rollingUpdate.maxSurge: many, not a number or a percentage",
      "spec.selector.matchLabels.a: number, not string",
      "spec.selector.matchExpressions[0].operator: required and missing",
      "spec.template: required and missing",
      "spec.deletion.order: First is not in the union",
      "spec.paused: string, not boolean",
    ]);
    expect(
      misfits(
        { phase: "ScalingUpNow", versions: [{ replicas: 1 }], deprecated: { v1beta1: { failureReason: "x" } } },
        status,
        "status",
      ),
    ).toEqual([
      "status.versions[0].version: required and missing",
      "status.phase: ScalingUpNow is not in the union",
      "status.deprecated.v1beta1.failureReason: not declared",
    ]);
  });

  it("fit the input of the rule of MachineDeployment of SPEC-0003, and refuse what the schema requires missing", () => {
    const asInput = (deployment: MachineDeployment): MachineDeploymentObject => deployment;
    const asSpec = (value: MachineDeploymentSpec): MachineDeploymentObject["spec"] => value;
    const asStatus = (value: MachineDeploymentStatus): NonNullable<MachineDeploymentObject["status"]> => value;

    expect([asInput, asSpec, asStatus].every((fit) => typeof fit === "function")).toBe(true);

    // @ts-expect-error: a MachineDeployment names its Cluster (machinedeployment_types.go:237-242)
    const noCluster: MachineDeploymentSpec = { selector: {}, template: TEMPLATE };
    // @ts-expect-error: a MachineDeployment has a selector (crd, `spec.required`)
    const noSelector: MachineDeploymentSpec = { clusterName: "c", template: TEMPLATE };
    // @ts-expect-error: a MachineDeployment has the template of its Machines (crd, `spec.required`)
    const noTemplate: MachineDeploymentSpec = { clusterName: "c", selector: {} };
    // @ts-expect-error: a strategy names its type (crd, `spec.rollout.strategy.required`)
    const noType: MachineDeploymentRolloutStrategy = { rollingUpdate: { maxSurge: 1 } };
    // @ts-expect-error: the phase is one of the enumeration of the schema (crd, `status.phase`)
    const noPhase: MachineDeploymentStatus = { phase: "ScalingUpNow" };
    // @ts-expect-error: the deprecated block of this kind holds no failure (machinedeployment_types.go:491-532)
    const noFailure: MachineDeploymentV1Beta1DeprecatedStatus = { failureReason: "x" };
    // The smallest spec of the schema, and a rollout, a remediation, a naming and a deletion with no field.
    const bare: [MachineDeploymentSpec, MachineDeploymentStatus] = [
      { clusterName: "c", selector: {}, template: TEMPLATE },
      {},
    ];
    const empty: [
      MachineDeploymentRolloutSpec,
      MachineDeploymentRemediationSpec,
      MachineNamingSpec,
      MachineDeploymentDeletionSpec,
    ] = [{}, {}, {}, {}];

    expect([noCluster, noSelector, noTemplate, noType, noPhase, noFailure, bare, empty]).toHaveLength(8);
  });
});

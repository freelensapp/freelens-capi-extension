import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import {
  CONDITIONS,
  DELETION_ORDER,
  fields,
  LABEL_SELECTOR,
  MACHINE_NAMING,
  misfits,
  V1BETA1_CONDITIONS,
  VERSIONS,
} from "../../../../test/type-shapes";
import { MachineDeployment } from "./machine-deployment-v1beta2";

import type { MachineDeploymentObject } from "../../../common/status/index";
import type { MachineNamingSpec } from "../types";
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
  selector: { required: true, value: LABEL_SELECTOR },
  template: { required: true, value: "object" },
  machineNaming: { required: false, value: MACHINE_NAMING },
  remediation: {
    required: false,
    value: fields<MachineDeploymentRemediationSpec>({
      maxInFlight: { required: false, value: "number or percentage" },
    }),
  },
  deletion: {
    required: false,
    value: fields<MachineDeploymentDeletionSpec>({ order: { required: false, value: DELETION_ORDER } }),
  },
  paused: { required: false, value: "boolean" },
});

// The status (api/core/v1beta2/machinedeployment_types.go:424-556; api/core/v1beta2/common_types.go:271-282).
const status = fields<MachineDeploymentStatus>({
  conditions: { required: false, value: CONDITIONS },
  observedGeneration: { required: false, value: "number" },
  selector: { required: false, value: "string" },
  replicas: { required: false, value: "number" },
  readyReplicas: { required: false, value: "number" },
  availableReplicas: { required: false, value: "number" },
  upToDateReplicas: { required: false, value: "number" },
  versions: { required: false, value: VERSIONS },
  phase: { required: false, value: { union: ["ScalingUp", "ScalingDown", "Running", "Failed", "Unknown"] } },
  deprecated: {
    required: false,
    value: fields<MachineDeploymentDeprecatedStatus>({
      v1beta1: {
        required: false,
        value: fields<MachineDeploymentV1Beta1DeprecatedStatus>({
          conditions: { required: false, value: V1BETA1_CONDITIONS },
          updatedReplicas: { required: false, value: "number" },
          readyReplicas: { required: false, value: "number" },
          availableReplicas: { required: false, value: "number" },
          unavailableReplicas: { required: false, value: "number" },
        }),
      },
    }),
  },
});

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

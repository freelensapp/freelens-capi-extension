import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { KubeadmControlPlane } from "./kubeadm-control-plane-v1beta2";

import type { KubeadmControlPlaneObject } from "../../../common/status/index";
import type {
  Condition,
  ContractVersionedObjectReference,
  MachineReadinessGate,
  MachineTaint,
  ObjectMeta,
  StatusVersion,
  V1Beta1Condition,
} from "../types";
import type {
  KubeadmControlPlaneDeprecatedStatus,
  KubeadmControlPlaneInitializationStatus,
  KubeadmControlPlaneMachineTemplate,
  KubeadmControlPlaneMachineTemplateDeletionSpec,
  KubeadmControlPlaneMachineTemplateSpec,
  KubeadmControlPlaneRemediationSpec,
  KubeadmControlPlaneRolloutBeforeSpec,
  KubeadmControlPlaneRolloutSpec,
  KubeadmControlPlaneRolloutStrategy,
  KubeadmControlPlaneRolloutStrategyRollingUpdate,
  KubeadmControlPlaneSpec,
  KubeadmControlPlaneStatus,
  KubeadmControlPlaneV1Beta1DeprecatedStatus,
  LastRemediationStatus,
  MachineNamingSpec,
} from "./kubeadm-control-plane-v1beta2";

// The cases of SPEC-0011, "Tests", "Unit", `kubeadm-control-plane-v1beta2.test.ts` (P3, P4): the static metadata of the
// model, and its types, written from the schema of Cluster API v1.14.4
// (controlplane/kubeadm/config/crd/bases/controlplane.cluster.x-k8s.io_kubeadmcontrolplanes.yaml), read against every
// KubeadmControlPlane of the fixtures, whose kubeadm configuration is the one field that the types leave out, and their
// fit with the input of the rule of KubeadmControlPlane of SPEC-0003.

describe("the model of a KubeadmControlPlane at v1beta2", () => {
  it("has the static metadata of the definition, and the title of the page, which lists every provider (crd:9-20; SPEC-0011, P1, P6)", () => {
    expect(KubeadmControlPlane.kind).toBe("KubeadmControlPlane");
    expect(KubeadmControlPlane.namespaced).toBe(true);
    expect(KubeadmControlPlane.apiBase).toBe("/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanes");
    expect(KubeadmControlPlane.crd).toEqual({
      apiVersions: ["controlplane.cluster.x-k8s.io/v1beta2"],
      plural: "kubeadmcontrolplanes",
      singular: "kubeadmcontrolplane",
      shortNames: ["kcp"],
      title: "Control Planes",
    });
  });
});

// Whether two types are the same, for the cases of what the model types.
type Same<One, Other> = [One] extends [Other] ? ([Other] extends [One] ? true : false) : false;

// The shape of an interface, checked against it by the type check: every key of the interface, each required as the
// interface makes it, and the kind of its value. The test reads the KubeadmControlPlanes of the fixtures against it: a
// field that the interface does not declare, a required one missing, or a value of another kind fails it. The same
// helpers as `machine-pool-v1beta2.test.ts` has, with a value of one kind or of another, as that of `maxSurge`.
type Shape =
  | "string"
  | "number"
  | "boolean"
  | { readonly either: readonly ("string" | "number")[] }
  | { readonly list: Shape }
  | { readonly map: "string" }
  | { readonly union: readonly string[] }
  | { readonly fields: Readonly<Record<string, { readonly required: boolean; readonly value: Shape }>> };

type ShapeOf<T> = {
  readonly [K in keyof T]-?: { readonly required: {} extends Pick<T, K> ? false : true; readonly value: Shape };
};

type Fields = Extract<Shape, { readonly fields: unknown }>;

function fields<T>(shape: ShapeOf<T>): Fields {
  return { fields: shape as Fields["fields"] };
}

const listOf = (value: Shape): Shape => ({ list: value });
const MAP: Shape = { map: "string" };
const STATUS: Shape = { union: ["True", "False", "Unknown"] };

// The template of the Machines (kubeadm_control_plane_types.go:482-563).
const machineTemplate = fields<KubeadmControlPlaneMachineTemplate>({
  metadata: {
    required: false,
    value: fields<ObjectMeta>({
      labels: { required: false, value: MAP },
      annotations: { required: false, value: MAP },
    }),
  },
  spec: {
    required: true,
    value: fields<KubeadmControlPlaneMachineTemplateSpec>({
      infrastructureRef: {
        required: true,
        value: fields<ContractVersionedObjectReference>({
          kind: { required: true, value: "string" },
          name: { required: true, value: "string" },
          apiGroup: { required: true, value: "string" },
        }),
      },
      readinessGates: {
        required: false,
        value: listOf(
          fields<MachineReadinessGate>({
            conditionType: { required: true, value: "string" },
            polarity: { required: false, value: { union: ["Positive", "Negative"] } },
          }),
        ),
      },
      deletion: {
        required: false,
        value: fields<KubeadmControlPlaneMachineTemplateDeletionSpec>({
          nodeDrainTimeoutSeconds: { required: false, value: "number" },
          nodeVolumeDetachTimeoutSeconds: { required: false, value: "number" },
          nodeDeletionTimeoutSeconds: { required: false, value: "number" },
        }),
      },
      taints: {
        required: false,
        value: listOf(
          fields<MachineTaint>({
            key: { required: true, value: "string" },
            value: { required: false, value: "string" },
            effect: { required: true, value: { union: ["NoSchedule", "PreferNoSchedule", "NoExecute"] } },
            propagation: { required: true, value: { union: ["Always", "OnInitialization"] } },
          }),
        ),
      },
    }),
  },
});

// The spec, but its kubeadm configuration (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:443-694).
const spec = fields<KubeadmControlPlaneSpec>({
  replicas: { required: false, value: "number" },
  version: { required: true, value: "string" },
  machineTemplate: { required: true, value: machineTemplate },
  rollout: {
    required: false,
    value: fields<KubeadmControlPlaneRolloutSpec>({
      before: {
        required: false,
        value: fields<KubeadmControlPlaneRolloutBeforeSpec>({
          certificatesExpiryDays: { required: false, value: "number" },
        }),
      },
      after: { required: false, value: "string" },
      strategy: {
        required: false,
        value: fields<KubeadmControlPlaneRolloutStrategy>({
          type: { required: true, value: { union: ["RollingUpdate"] } },
          rollingUpdate: {
            required: false,
            value: fields<KubeadmControlPlaneRolloutStrategyRollingUpdate>({
              maxSurge: { required: false, value: { either: ["number", "string"] } },
            }),
          },
        }),
      },
    }),
  },
  remediation: {
    required: false,
    value: fields<KubeadmControlPlaneRemediationSpec>({
      maxRetry: { required: false, value: "number" },
      retryPeriodSeconds: { required: false, value: "number" },
      minHealthyPeriodSeconds: { required: false, value: "number" },
    }),
  },
  machineNaming: {
    required: false,
    value: fields<MachineNamingSpec>({ template: { required: false, value: "string" } }),
  },
});

// The status (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:696-866).
const status = fields<KubeadmControlPlaneStatus>({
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
  initialization: {
    required: false,
    value: fields<KubeadmControlPlaneInitializationStatus>({
      controlPlaneInitialized: { required: false, value: "boolean" },
    }),
  },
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
  version: { required: false, value: "string" },
  observedGeneration: { required: false, value: "number" },
  lastRemediation: {
    required: false,
    value: fields<LastRemediationStatus>({
      machine: { required: true, value: "string" },
      time: { required: true, value: "string" },
      retryCount: { required: true, value: "number" },
    }),
  },
  deprecated: {
    required: false,
    value: fields<KubeadmControlPlaneDeprecatedStatus>({
      v1beta1: {
        required: false,
        value: fields<KubeadmControlPlaneV1Beta1DeprecatedStatus>({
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
          failureReason: { required: false, value: "string" },
          failureMessage: { required: false, value: "string" },
          updatedReplicas: { required: false, value: "number" },
          readyReplicas: { required: false, value: "number" },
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
  if ("either" in shape) {
    return shape.either.some((each) => typeof value === each)
      ? []
      : [`${path}: ${typeof value}, not ${shape.either.join(" or ")}`];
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
  spec: KubeadmControlPlaneSpec;
  status?: KubeadmControlPlaneStatus;
};

const controlPlanesOf = (state: string) => ofKind<Fixture>(fixtureSet(state), "KubeadmControlPlane");

// The misfit of the kubeadm configuration, the one field of the spec that the types leave out (P4). The test reads its
// name among the keys of the spec, and nothing in it.
const NOT_TYPED = "spec.kubeadmConfigSpec: not declared";

const TEMPLATE: KubeadmControlPlaneMachineTemplate = {
  spec: { infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachineTemplate", name: "cp" } },
};

// The sets that hold a KubeadmControlPlane which the cases below name; the case of the shapes reads every set, so that a
// set added with a control plane is read too.
const NAMED_STATES = ["control-plane-remediating", "no-status", "provisioning"];

describe("the types of a KubeadmControlPlane", () => {
  it("find one in each of the sets of the fixtures that the cases name", () => {
    expect(STATES.filter((state) => controlPlanesOf(state).length > 0)).toEqual(expect.arrayContaining(NAMED_STATES));
  });

  it.each(STATES)(
    "fit every KubeadmControlPlane of %s, read at v1beta2: no field undeclared but the kubeadm configuration, no required one missing",
    (state) => {
      for (const controlPlane of controlPlanesOf(state)) {
        expect(controlPlane.apiVersion).toBe("controlplane.cluster.x-k8s.io/v1beta2");
        expect(
          [
            ...misfits(controlPlane.spec, spec, "spec"),
            ...(controlPlane.status === undefined ? [] : misfits(controlPlane.status, status, "status")),
          ].filter((misfit) => misfit !== NOT_TYPED),
          controlPlane.metadata.name,
        ).toEqual([]);
      }
    },
  );

  it("leave out the kubeadm configuration, which the fixtures hold, and type the six other fields of the spec (SPEC-0011, P3, P4; SPEC-0001, A3, R3.36)", () => {
    const misfitsOfSpecs = STATES.flatMap(controlPlanesOf).flatMap(({ spec: value }) => misfits(value, spec, "spec"));
    const exactly: Same<
      keyof KubeadmControlPlane["spec"],
      "replicas" | "version" | "machineTemplate" | "rollout" | "remediation" | "machineNaming"
    > = true;

    // @ts-expect-error: the spec of the model holds no configuration of kubeadm
    const configuration: KubeadmControlPlane["spec"]["kubeadmConfigSpec"] = undefined;

    // The object of the cluster holds it, and the model does not declare it.
    expect([...new Set(misfitsOfSpecs)]).toEqual([NOT_TYPED]);
    expect([exactly, configuration]).toEqual([true, undefined]);
    // The shape has the keys of the interface, which the type check holds.
    expect(Object.keys(spec.fields).sort()).toEqual([
      "machineNaming",
      "machineTemplate",
      "remediation",
      "replicas",
      "rollout",
      "version",
    ]);
  });

  it("read the rollout, the remediation, the last remediation, the versions and the deprecated block of the fixtures as typed", () => {
    const [remediating] = controlPlanesOf("control-plane-remediating");
    const [provisioning] = controlPlanesOf("provisioning");
    const [bare] = controlPlanesOf("no-status");
    const { rollout, remediation, machineTemplate: template } = remediating.spec;
    const last: LastRemediationStatus | undefined = remediating.status?.lastRemediation;
    const deprecated = remediating.status?.deprecated?.v1beta1;

    expect(rollout?.strategy).toEqual({ type: "RollingUpdate", rollingUpdate: { maxSurge: 0 } });
    expect(remediation).toEqual({ retryPeriodSeconds: 600 });
    expect(template.spec.infrastructureRef).toEqual({
      apiGroup: "infrastructure.cluster.x-k8s.io",
      kind: "DevMachineTemplate",
      name: expect.any(String),
    });
    expect(template.metadata?.labels?.["cluster.x-k8s.io/cluster-name"]).toBe(
      "freelens-capi-control-plane-remediating",
    );
    expect(template.metadata?.annotations).toBeUndefined();

    // The last remediation, with a count of 0, which the schema requires.
    expect(last).toEqual({ machine: expect.any(String), time: expect.any(String), retryCount: 0 });
    expect(remediating.status?.versions?.map((version) => version.version)).toContain(remediating.status?.version);
    expect(remediating.status?.initialization).toEqual({ controlPlaneInitialized: true });
    expect(remediating.status?.selector).toMatch(/^cluster\.x-k8s\.io\/cluster-name=/);
    // The three counters of v1beta1, which the controller writes at 0 too.
    expect([deprecated?.updatedReplicas, deprecated?.readyReplicas, deprecated?.unavailableReplicas]).toEqual([
      expect.any(Number),
      expect.any(Number),
      expect.any(Number),
    ]);
    expect([deprecated?.failureReason, deprecated?.failureMessage]).toEqual([undefined, undefined]);
    expect(deprecated?.conditions?.map((condition) => condition.type)).toContain("Available");

    // A control plane whose controller wrote no initialization yet, and one with no status.
    expect(provisioning.status?.initialization).toBeUndefined();
    expect(provisioning.status?.lastRemediation).toBeUndefined();
    expect(bare.status).toBeUndefined();
  });

  it("read a field that the types do not declare, a required one missing, and a value of another kind as misfits", () => {
    expect(misfits({ version: "v1.37.0", machineTemplate: TEMPLATE, extra: 1 }, spec, "spec")).toEqual([
      "spec.extra: not declared",
    ]);
    expect(
      misfits(
        {
          replicas: "3",
          machineTemplate: { metadata: { name: "n", labels: { a: 1 } }, spec: { taints: [{ key: "k" }] } },
          rollout: { before: { certificatesExpiryDays: "30" }, strategy: { type: "OnDelete" } },
          remediation: { maxRetry: "3" },
          machineNaming: { template: 1 },
        },
        spec,
        "spec",
      ),
    ).toEqual([
      "spec.replicas: string, not number",
      "spec.version: required and missing",
      "spec.machineTemplate.metadata.name: not declared",
      "spec.machineTemplate.metadata.labels.a: number, not string",
      "spec.machineTemplate.spec.infrastructureRef: required and missing",
      "spec.machineTemplate.spec.taints[0].effect: required and missing",
      "spec.machineTemplate.spec.taints[0].propagation: required and missing",
      "spec.rollout.before.certificatesExpiryDays: string, not number",
      "spec.rollout.strategy.type: OnDelete is not in the union",
      "spec.remediation.maxRetry: string, not number",
      "spec.machineNaming.template: number, not string",
    ]);
    expect(
      misfits(
        {
          initialization: { controlPlaneInitialized: "true" },
          versions: [{ replicas: 1 }],
          lastRemediation: { machine: "m", time: "2026-01-01T00:00:00Z" },
          deprecated: { v1beta1: { updatedReplicas: "1", availableReplicas: 1 } },
        },
        status,
        "status",
      ),
    ).toEqual([
      "status.initialization.controlPlaneInitialized: string, not boolean",
      "status.versions[0].version: required and missing",
      "status.lastRemediation.retryCount: required and missing",
      "status.deprecated.v1beta1.availableReplicas: not declared",
      "status.deprecated.v1beta1.updatedReplicas: string, not number",
    ]);
  });

  it("read back a made-up spec with every field that no fixture sets, the surge as a number and as a text (SPEC-0011, P3)", () => {
    const whole: KubeadmControlPlaneSpec = {
      replicas: 3,
      version: "v1.37.0",
      machineTemplate: {
        metadata: { labels: { team: "a" }, annotations: { note: "b" } },
        spec: {
          ...TEMPLATE.spec,
          readinessGates: [{ conditionType: "Example", polarity: "Negative" }],
          deletion: { nodeDrainTimeoutSeconds: 1, nodeVolumeDetachTimeoutSeconds: 2, nodeDeletionTimeoutSeconds: 3 },
          taints: [{ key: "k", value: "v", effect: "NoSchedule", propagation: "Always" }],
        },
      },
      rollout: {
        before: { certificatesExpiryDays: 30 },
        after: "2026-01-01T00:00:00Z",
        strategy: { type: "RollingUpdate", rollingUpdate: { maxSurge: 0 } },
      },
      remediation: { maxRetry: 5, retryPeriodSeconds: 600, minHealthyPeriodSeconds: 3600 },
      machineNaming: { template: "{{ .cluster.name }}-{{ .random }}" },
    };
    const surge = (maxSurge: unknown) =>
      misfits(
        { ...whole, rollout: { strategy: { type: "RollingUpdate", rollingUpdate: { maxSurge } } } },
        spec,
        "spec",
      );

    expect(misfits(whole, spec, "spec")).toEqual([]);
    expect([surge(1), surge("1"), surge(true)]).toEqual([
      [],
      [],
      ["spec.rollout.strategy.rollingUpdate.maxSurge: boolean, not number or string"],
    ]);
  });

  it("fit the input of the rule of KubeadmControlPlane of SPEC-0003, and refuse what the schema requires missing", () => {
    const asInput = (controlPlane: KubeadmControlPlane): KubeadmControlPlaneObject => controlPlane;
    const asSpec = (value: KubeadmControlPlaneSpec): KubeadmControlPlaneObject["spec"] => value;
    const asStatus = (value: KubeadmControlPlaneStatus): NonNullable<KubeadmControlPlaneObject["status"]> => value;

    expect([asInput, asSpec, asStatus].every((fit) => typeof fit === "function")).toBe(true);

    // @ts-expect-error: a control plane names the version of Kubernetes (kubeadm_control_plane_types.go:450-454)
    const noVersion: KubeadmControlPlaneSpec = { machineTemplate: TEMPLATE };
    // @ts-expect-error: a control plane has the template of its Machines (kubeadm_control_plane_types.go:456-459)
    const noTemplate: KubeadmControlPlaneSpec = { version: "v1.37.0" };
    // @ts-expect-error: the template has the spec of the Machines (kubeadm_control_plane_types.go:490-493)
    const noSpec: KubeadmControlPlaneMachineTemplate = { metadata: { labels: {} } };
    // @ts-expect-error: the spec of the Machines names the template of their infrastructure machines (kubeadm_control_plane_types.go:499-502)
    const noReference: KubeadmControlPlaneMachineTemplateSpec = { taints: [] };
    // @ts-expect-error: a strategy has its type (kubeadm_control_plane_types.go:604-608)
    const noType: KubeadmControlPlaneRolloutStrategy = { rollingUpdate: { maxSurge: 1 } };
    // @ts-expect-error: the type of a strategy is the one of the enumeration of the schema (kubeadm_control_plane_types.go:28-36)
    const otherType: KubeadmControlPlaneRolloutStrategy = { type: "OnDelete" };
    // @ts-expect-error: a last remediation has the count of its retries (kubeadm_control_plane_types.go:861-865)
    const noCount: LastRemediationStatus = { machine: "m", time: "2026-01-01T00:00:00Z" };
    // Every field of these is optional: the schema requires one of them and names none.
    const bare: [KubeadmControlPlaneRolloutSpec, KubeadmControlPlaneRemediationSpec, KubeadmControlPlaneStatus] = [
      {},
      {},
      {},
    ];

    expect([noVersion, noTemplate, noSpec, noReference, noType, otherType, noCount, bare]).toHaveLength(8);
  });

  // The case of SPEC-0008, "Tests", "Unit" (P5), which the details of a Machine rest on: the threshold of the
  // certificates of a control plane, read back as typed through the model and through the plain data of the status
  // model, which types no other field of the rollout.
  it("read the days before the expiry of the certificates through the model and through the plain data, a number that may be unset (SPEC-0008, P5)", () => {
    type PlainRollout = NonNullable<KubeadmControlPlaneObject["spec"]["rollout"]>;

    const typed: Same<KubeadmControlPlaneRolloutBeforeSpec["certificatesExpiryDays"], number | undefined> = true;
    const plain: [
      Same<keyof KubeadmControlPlaneObject["spec"], "replicas" | "version" | "rollout">,
      Same<keyof PlainRollout, "before">,
      Same<keyof NonNullable<PlainRollout["before"]>, "certificatesExpiryDays">,
    ] = [true, true, true];
    const ofModel: KubeadmControlPlaneSpec = {
      version: "v1.37.0",
      machineTemplate: TEMPLATE,
      rollout: { before: { certificatesExpiryDays: 30 } },
    };
    const asPlainData: KubeadmControlPlaneObject["spec"] = ofModel;
    // A control plane that sets none: the field, its parent and the rollout may each be left out.
    const unset: KubeadmControlPlaneSpec["rollout"][] = [undefined, {}, { before: {} }];

    expect([typed, plain]).toEqual([true, [true, true, true]]);
    expect([
      ofModel.rollout?.before?.certificatesExpiryDays,
      asPlainData.rollout?.before?.certificatesExpiryDays,
    ]).toEqual([30, 30]);
    expect(unset.map((rollout) => rollout?.before?.certificatesExpiryDays)).toEqual([undefined, undefined, undefined]);
  });
});

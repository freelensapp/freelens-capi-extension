import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { KubeadmControlPlaneTemplate } from "./kubeadm-control-plane-template-v1beta2";

import type { MachineTaint, ObjectMeta } from "../types";
import type {
  KubeadmControlPlaneTemplateMachineTemplate,
  KubeadmControlPlaneTemplateMachineTemplateDeletionSpec,
  KubeadmControlPlaneTemplateMachineTemplateSpec,
  KubeadmControlPlaneTemplateResource,
  KubeadmControlPlaneTemplateResourceSpec,
  KubeadmControlPlaneTemplateSpec,
} from "./kubeadm-control-plane-template-v1beta2";
import type {
  KubeadmControlPlaneRemediationSpec,
  KubeadmControlPlaneRolloutBeforeSpec,
  KubeadmControlPlaneRolloutSpec,
  KubeadmControlPlaneRolloutStrategy,
  KubeadmControlPlaneRolloutStrategyRollingUpdate,
  MachineNamingSpec,
} from "./kubeadm-control-plane-v1beta2";

// The cases of SPEC-0011, "Tests", "Unit", for the model of the KubeadmControlPlaneTemplate (P3, P4), as those of the
// KubeadmControlPlane beside it: the static metadata, and the types, written from the schema of the definition
// (controlplane/kubeadm/config/crd/bases/controlplane.cluster.x-k8s.io_kubeadmcontrolplanetemplates.yaml), read against
// every template of the fixtures, whose kubeadm configuration is the one field that they leave out.

describe("the model of a KubeadmControlPlaneTemplate at v1beta2", () => {
  it("has the static metadata of the definition (SPEC-0011, P3)", () => {
    expect(KubeadmControlPlaneTemplate.kind).toBe("KubeadmControlPlaneTemplate");
    expect(KubeadmControlPlaneTemplate.namespaced).toBe(true);
    expect(KubeadmControlPlaneTemplate.apiBase).toBe(
      "/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanetemplates",
    );
    expect(KubeadmControlPlaneTemplate.crd).toEqual({
      apiVersions: ["controlplane.cluster.x-k8s.io/v1beta2"],
      plural: "kubeadmcontrolplanetemplates",
      singular: "kubeadmcontrolplanetemplate",
      shortNames: [],
      title: "Kubeadm Control Plane Templates",
    });
  });
});

// Whether two types are the same, for the case of what the model types.
type Same<One, Other> = [One] extends [Other] ? ([Other] extends [One] ? true : false) : false;

// The shape of an interface, checked against it by the type check, with the helpers of
// `kubeadm-control-plane-v1beta2.test.ts`: every key of the interface, each required as the interface makes it, and the
// kind of its value.
type Shape =
  | "string"
  | "number"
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

const optional = <V extends Shape>(value: V) => ({ required: false, value }) as const;
const required = <V extends Shape>(value: V) => ({ required: true, value }) as const;
const metadata = fields<ObjectMeta>({
  labels: optional({ map: "string" }),
  annotations: optional({ map: "string" }),
});

const spec = fields<KubeadmControlPlaneTemplateSpec>({
  template: required(
    fields<KubeadmControlPlaneTemplateResource>({
      metadata: optional(metadata),
      spec: optional(
        fields<KubeadmControlPlaneTemplateResourceSpec>({
          machineTemplate: optional(
            fields<KubeadmControlPlaneTemplateMachineTemplate>({
              metadata: optional(metadata),
              spec: optional(
                fields<KubeadmControlPlaneTemplateMachineTemplateSpec>({
                  deletion: optional(
                    fields<KubeadmControlPlaneTemplateMachineTemplateDeletionSpec>({
                      nodeDrainTimeoutSeconds: optional("number"),
                      nodeVolumeDetachTimeoutSeconds: optional("number"),
                      nodeDeletionTimeoutSeconds: optional("number"),
                    }),
                  ),
                  taints: optional({
                    list: fields<MachineTaint>({
                      key: required("string"),
                      value: optional("string"),
                      effect: required({ union: ["NoSchedule", "PreferNoSchedule", "NoExecute"] }),
                      propagation: required({ union: ["Always", "OnInitialization"] }),
                    }),
                  }),
                }),
              ),
            }),
          ),
          rollout: optional(
            fields<KubeadmControlPlaneRolloutSpec>({
              before: optional(
                fields<KubeadmControlPlaneRolloutBeforeSpec>({ certificatesExpiryDays: optional("number") }),
              ),
              after: optional("string"),
              strategy: optional(
                fields<KubeadmControlPlaneRolloutStrategy>({
                  type: required({ union: ["RollingUpdate"] }),
                  rollingUpdate: optional(
                    fields<KubeadmControlPlaneRolloutStrategyRollingUpdate>({
                      maxSurge: optional({ either: ["number", "string"] }),
                    }),
                  ),
                }),
              ),
            }),
          ),
          remediation: optional(
            fields<KubeadmControlPlaneRemediationSpec>({
              maxRetry: optional("number"),
              retryPeriodSeconds: optional("number"),
              minHealthyPeriodSeconds: optional("number"),
            }),
          ),
          machineNaming: optional(fields<MachineNamingSpec>({ template: optional("string") })),
        }),
      ),
    }),
  ),
});

// What of a value does not fit a shape, by its path. No value of the object is in what it says.
function misfits(value: unknown, shape: Shape, path: string): string[] {
  if (shape === "string" || shape === "number") return typeof value === shape ? [] : [`${path}: not a ${shape}`];
  if ("either" in shape) {
    return shape.either.some((each) => typeof value === each) ? [] : [`${path}: not a ${shape.either.join(" or a ")}`];
  }
  if ("union" in shape) return shape.union.includes(value as string) ? [] : [`${path}: not in the union`];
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

interface Fixture {
  readonly apiVersion: string;
  readonly metadata: { readonly name: string };
  readonly spec: KubeadmControlPlaneTemplateSpec;
}

const templatesOf = (state: string) => ofKind<Fixture>(fixtureSet(state), "KubeadmControlPlaneTemplate");
const WITH_ONE = STATES.filter((state) => templatesOf(state).length > 0);

// The misfit of the kubeadm configuration, the one field that the types leave out (P4). The test reads its name among
// the keys of the spec, and nothing in it.
const NOT_TYPED = "spec.template.spec.kubeadmConfigSpec: not declared";

describe("the types of a KubeadmControlPlaneTemplate", () => {
  it("find one in many sets of the fixtures", () => {
    expect(WITH_ONE.length).toBeGreaterThan(20);
  });

  it.each(WITH_ONE)(
    "fit every KubeadmControlPlaneTemplate of %s: no field undeclared but the kubeadm configuration, no required one missing",
    (state) => {
      for (const template of templatesOf(state)) {
        expect(template.apiVersion).toBe("controlplane.cluster.x-k8s.io/v1beta2");
        expect(
          misfits(template.spec, spec, "spec").filter((misfit) => misfit !== NOT_TYPED),
          template.metadata.name,
        ).toEqual([]);
      }
    },
  );

  it("leave out the kubeadm configuration, which the fixtures hold, and type the four other fields (SPEC-0011, P3, P4; SPEC-0001, A3, R3.36)", () => {
    const found = WITH_ONE.flatMap(templatesOf).flatMap(({ spec: value }) => misfits(value, spec, "spec"));
    const exactly: Same<
      keyof KubeadmControlPlaneTemplateResourceSpec,
      "machineTemplate" | "rollout" | "remediation" | "machineNaming"
    > = true;

    // @ts-expect-error: the spec of the model holds no configuration of kubeadm
    const configuration: KubeadmControlPlaneTemplateResourceSpec["kubeadmConfigSpec"] = undefined;

    expect([...new Set(found)]).toEqual([NOT_TYPED]);
    expect([exactly, configuration]).toEqual([true, undefined]);
  });

  it("read the threshold, the remediation and the strategy of the fixtures as typed", () => {
    const [threshold] = templatesOf("machine-states");
    const [remediating] = templatesOf("control-plane-remediating");

    expect(threshold.spec.template.spec?.rollout).toEqual({ before: { certificatesExpiryDays: expect.any(Number) } });
    expect(remediating.spec.template.spec?.remediation).toEqual({ retryPeriodSeconds: expect.any(Number) });
    expect(remediating.spec.template.spec?.rollout?.strategy).toEqual({
      type: "RollingUpdate",
      rollingUpdate: { maxSurge: 0 },
    });
  });

  it("read back a made-up spec with every field that no fixture sets, the surge as a number and as a text", () => {
    const whole = (maxSurge: number | string): KubeadmControlPlaneTemplateSpec => ({
      template: {
        metadata: { labels: { team: "a" }, annotations: { note: "b" } },
        spec: {
          machineTemplate: {
            metadata: { labels: { team: "a" }, annotations: { note: "b" } },
            spec: {
              deletion: {
                nodeDrainTimeoutSeconds: 1,
                nodeVolumeDetachTimeoutSeconds: 2,
                nodeDeletionTimeoutSeconds: 3,
              },
              taints: [{ key: "k", value: "v", effect: "NoSchedule", propagation: "Always" }],
            },
          },
          rollout: {
            before: { certificatesExpiryDays: 30 },
            after: "2026-01-01T00:00:00Z",
            strategy: { type: "RollingUpdate", rollingUpdate: { maxSurge } },
          },
          remediation: { maxRetry: 5, retryPeriodSeconds: 600, minHealthyPeriodSeconds: 3600 },
          machineNaming: { template: "{{ .cluster.name }}-{{ .random }}" },
        },
      },
    });

    expect(misfits(whole(1), spec, "spec")).toEqual([]);
    expect(misfits(whole("25%"), spec, "spec")).toEqual([]);
  });

  it("read a field that the types do not declare, a required one missing and a value of another kind as misfits", () => {
    expect(misfits({}, spec, "spec")).toEqual(["spec.template: required and missing"]);
    expect(
      misfits(
        {
          template: {
            metadata: { name: "n", labels: { a: 1 } },
            spec: {
              // The fields that the topology writes, which a template has not (ttypes:84-88, 116-122).
              replicas: 3,
              version: "v1.37.0",
              machineTemplate: { spec: { infrastructureRef: {}, readinessGates: [], taints: [{ key: "k" }] } },
              rollout: { after: 1, strategy: { type: "OnDelete", rollingUpdate: { maxSurge: true } } },
              remediation: { maxRetry: "3" },
            },
          },
        },
        spec,
        "spec",
      ),
    ).toEqual([
      "spec.template.metadata.name: not declared",
      "spec.template.metadata.labels.a: not a string",
      "spec.template.spec.replicas: not declared",
      "spec.template.spec.version: not declared",
      "spec.template.spec.machineTemplate.spec.infrastructureRef: not declared",
      "spec.template.spec.machineTemplate.spec.readinessGates: not declared",
      "spec.template.spec.machineTemplate.spec.taints[0].effect: required and missing",
      "spec.template.spec.machineTemplate.spec.taints[0].propagation: required and missing",
      "spec.template.spec.rollout.after: not a string",
      "spec.template.spec.rollout.strategy.type: not in the union",
      "spec.template.spec.rollout.strategy.rollingUpdate.maxSurge: not a number or a string",
      "spec.template.spec.remediation.maxRetry: not a number",
    ]);
  });
});

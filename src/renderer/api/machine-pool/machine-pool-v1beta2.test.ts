import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { MachinePool } from "./machine-pool-v1beta2";

import type { MachinePoolObject } from "../../../common/status/index";
import type {
  Bootstrap,
  Condition,
  ContractVersionedObjectReference,
  MachineDeletionSpec,
  MachineReadinessGate,
  MachineSpec,
  MachineTaint,
  MachineTemplateSpec,
  ObjectMeta,
  StatusVersion,
  V1Beta1Condition,
} from "../types";
import type {
  MachinePoolDeprecatedStatus,
  MachinePoolInitializationStatus,
  MachinePoolNodeReference,
  MachinePoolSpec,
  MachinePoolStatus,
  MachinePoolV1Beta1DeprecatedStatus,
} from "./machine-pool-v1beta2";

// The cases of SPEC-0010, "Tests", "Unit", `machine-pool-v1beta2.test.ts`: the static metadata of the model, and its
// types, written from the schema of Cluster API v1.14.4 (core/config/crd/bases/cluster.x-k8s.io_machinepools.yaml),
// read against every MachinePool of the fixtures, the metadata of the template among them, and their fit with the
// input of the rule of MachinePool of SPEC-0003.

describe("the model of a MachinePool at v1beta2", () => {
  it("has the static metadata of the definition, and the title of the page (crd:9-19; SPEC-0010, P10)", () => {
    expect(MachinePool.kind).toBe("MachinePool");
    expect(MachinePool.namespaced).toBe(true);
    expect(MachinePool.apiBase).toBe("/apis/cluster.x-k8s.io/v1beta2/machinepools");
    expect(MachinePool.crd).toEqual({
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      plural: "machinepools",
      singular: "machinepool",
      shortNames: ["mp"],
      title: "Machine Pools",
    });
  });
});

// The shape of an interface, checked against it by the type check: every key of the interface, each required as the
// interface makes it, and the kind of its value. The test reads the MachinePools of the fixtures against it: a field
// that the interface does not declare, a required one missing, or a value of another kind fails it. The same helpers
// as `machine-v1beta2.test.ts` has, with the map of the labels and of the annotations of a template.
type Shape =
  | "string"
  | "number"
  | "boolean"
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
const MAP: Shape = { map: "string" };
const STATUS: Shape = { union: ["True", "False", "Unknown"] };

const reference = fields<ContractVersionedObjectReference>({
  kind: { required: true, value: "string" },
  name: { required: true, value: "string" },
  apiGroup: { required: true, value: "string" },
});

// The spec of a Machine, which the template carries whole (api/core/v1beta2/machine_types.go:416-531, 781-795).
const machineSpec = fields<MachineSpec>({
  clusterName: { required: true, value: "string" },
  bootstrap: {
    required: true,
    value: fields<Bootstrap>({
      configRef: { required: false, value: reference },
      dataSecretName: { required: false, value: "string" },
    }),
  },
  infrastructureRef: { required: true, value: reference },
  version: { required: false, value: "string" },
  providerID: { required: false, value: "string" },
  failureDomain: { required: false, value: "string" },
  minReadySeconds: { required: false, value: "number" },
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
    value: fields<MachineDeletionSpec>({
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
});

// The template of the Machines, with its metadata (api/core/v1beta2/machineset_types.go:259-270;
// api/core/v1beta2/common_types.go:361-375).
const template = fields<MachineTemplateSpec>({
  metadata: {
    required: false,
    value: fields<ObjectMeta>({
      labels: { required: false, value: MAP },
      annotations: { required: false, value: MAP },
    }),
  },
  spec: { required: true, value: machineSpec },
});

// The spec (api/core/v1beta2/machinepool_types.go:67-100).
const spec = fields<MachinePoolSpec>({
  clusterName: { required: true, value: "string" },
  replicas: { required: false, value: "number" },
  template: { required: true, value: template },
  providerIDList: { required: false, value: listOf("string") },
  failureDomains: { required: false, value: listOf("string") },
});

const condition = fields<Condition>({
  type: { required: true, value: "string" },
  status: { required: true, value: STATUS },
  observedGeneration: { required: false, value: "number" },
  lastTransitionTime: { required: true, value: "string" },
  reason: { required: true, value: "string" },
  message: { required: true, value: "string" },
});

const PHASES = [
  "Pending",
  "Provisioning",
  "Provisioned",
  "Running",
  "ScalingUp",
  "ScalingDown",
  "Scaling",
  "Deleting",
  "Failed",
  "Unknown",
];

// The status (api/core/v1beta2/machinepool_types.go:102-241; api/core/v1beta2/common_types.go:271-282).
const status = fields<MachinePoolStatus>({
  conditions: { required: false, value: listOf(condition) },
  initialization: {
    required: false,
    value: fields<MachinePoolInitializationStatus>({
      infrastructureProvisioned: { required: false, value: "boolean" },
      bootstrapDataSecretCreated: { required: false, value: "boolean" },
    }),
  },
  nodeRefs: {
    required: false,
    value: listOf(
      fields<MachinePoolNodeReference>({
        apiVersion: { required: false, value: "string" },
        kind: { required: false, value: "string" },
        name: { required: false, value: "string" },
        uid: { required: false, value: "string" },
      }),
    ),
  },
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
  phase: { required: false, value: { union: PHASES } },
  observedGeneration: { required: false, value: "number" },
  deprecated: {
    required: false,
    value: fields<MachinePoolDeprecatedStatus>({
      v1beta1: {
        required: false,
        value: fields<MachinePoolV1Beta1DeprecatedStatus>({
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
  spec: MachinePoolSpec;
  status?: MachinePoolStatus;
};

// A kind that carries the same template: a MachineSet and a MachineDeployment (SPEC-0010, "The model of a
// MachinePool").
type Templated = { apiVersion: string; metadata: { name: string }; spec: { template: MachineTemplateSpec } };

const INFRASTRUCTURE = { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachinePool", name: "p" };
const TEMPLATE = { spec: { clusterName: "c", bootstrap: {}, infrastructureRef: INFRASTRUCTURE } };

// The four sets that hold a MachinePool of a state of its own, the last of them the set of SPEC-0010, P12; the case of the
// shapes reads every set, so that each other set with a pool, as `topology-states`, is read too.
const POOL_STATES = ["machine-pool-without-machines", "machine-pools", "no-status", "machine-pool-states"];

describe("the types of a MachinePool", () => {
  it("find a MachinePool in each of the four sets of the fixtures made for one", () => {
    expect(STATES.filter((state) => ofKind(fixtureSet(state), "MachinePool").length > 0)).toEqual(
      expect.arrayContaining(POOL_STATES),
    );
  });

  it.each(STATES)(
    "fit every MachinePool of %s, read at v1beta2: no field undeclared, no required one missing",
    (state) => {
      for (const pool of ofKind<Fixture>(fixtureSet(state), "MachinePool")) {
        expect(pool.apiVersion).toBe("cluster.x-k8s.io/v1beta2");
        expect([
          ...misfits(pool.spec, spec, "spec"),
          ...(pool.status === undefined ? [] : misfits(pool.status, status, "status")),
        ]).toEqual([]);
      }
    },
  );

  it("read the metadata of the template of the pools of the fixtures as typed, its labels and no annotations", () => {
    const [pool] = ofKind<Fixture>(fixtureSet("machine-pools"), "MachinePool");
    const [bare] = ofKind<Fixture>(fixtureSet("no-status"), "MachinePool");
    const labels: Record<string, string> | undefined = pool.spec.template.metadata?.labels;
    const annotations: Record<string, string> | undefined = pool.spec.template.metadata?.annotations;

    expect(labels).toEqual({
      "cluster.x-k8s.io/cluster-name": "freelens-capi-machine-pools",
      "topology.cluster.x-k8s.io/owned": "",
      "topology.cluster.x-k8s.io/pool-name": "mp-0",
    });
    expect(annotations).toBeUndefined();
    // A template with no metadata: the schema does not require it (crd, `spec.template.required`).
    expect(bare.spec.template.metadata).toBeUndefined();
    expect(bare.spec.template.spec.clusterName).toBe(bare.spec.clusterName);
  });

  it.each(["MachineSet", "MachineDeployment"])(
    "fit the template of every %s of the fixtures, whose type is the same, its metadata among its fields",
    (kind) => {
      const objects = STATES.flatMap((state) => ofKind<Templated>(fixtureSet(state), kind));
      const labels: (Record<string, string> | undefined)[] = objects.map(
        (object) => object.spec.template.metadata?.labels,
      );

      expect(objects.length).toBeGreaterThan(0);
      // At least one of them carries labels in the metadata of its template, so the shape reads the field.
      expect(labels.filter((item) => item !== undefined && Object.keys(item).length > 0).length).toBeGreaterThan(0);
      expect(objects.flatMap((object) => misfits(object.spec.template, template, object.metadata.name))).toEqual([]);
    },
  );

  it("read the deprecated block, the node references, the versions and the phase of the fixtures as typed", () => {
    const [pool] = ofKind<Fixture>(fixtureSet("machine-pools"), "MachinePool");
    const [withoutMachines] = ofKind<Fixture>(fixtureSet("machine-pool-without-machines"), "MachinePool");
    const [bare] = ofKind<Fixture>(fixtureSet("no-status"), "MachinePool");
    const deprecated = pool.status?.deprecated?.v1beta1;

    // The conditions of v1beta1, with the `Ready` that the status model reads (SPEC-0003, P10), and the three
    // counters, each left out at 0 (SPEC-0010, fact 7).
    expect(deprecated?.conditions?.map((item) => item.type)).toEqual([
      "Ready",
      "BootstrapReady",
      "InfrastructureReady",
      "ReplicasReady",
    ]);
    expect(deprecated?.conditions?.[0]).toEqual({
      lastTransitionTime: expect.any(String),
      reason: "WaitingForReplicasReady",
      severity: "Info",
      status: "False",
      type: "Ready",
    });
    expect([deprecated?.readyReplicas, deprecated?.availableReplicas, deprecated?.unavailableReplicas]).toEqual([
      undefined,
      undefined,
      1,
    ]);
    expect([deprecated?.failureReason, deprecated?.failureMessage]).toEqual([undefined, undefined]);

    // A node reference with the four fields that the controller writes.
    expect(pool.status?.nodeRefs).toEqual([
      { apiVersion: "v1", kind: "Node", name: "freelens-capi-machine-pools-worker-bpnyd0", uid: expect.any(String) },
    ]);
    expect(pool.spec.providerIDList).toEqual(["docker:////freelens-capi-machine-pools-worker-bpnyd0"]);
    expect(pool.spec.failureDomains).toBeUndefined();

    expect(pool.status?.versions).toEqual([{ replicas: 1, version: "v1.37.0" }]);
    expect(pool.status?.versions?.[0].version).toBe(pool.spec.template.spec.version);
    expect([pool.status?.phase, withoutMachines.status?.phase].every((phase) => PHASES.includes(String(phase)))).toBe(
      true,
    );
    expect(pool.status?.phase).toBe("ScalingUp");
    expect(pool.status?.initialization).toEqual({ bootstrapDataSecretCreated: true, infrastructureProvisioned: true });
    expect([
      pool.status?.replicas,
      pool.status?.readyReplicas,
      pool.status?.availableReplicas,
      pool.status?.upToDateReplicas,
    ]).toEqual([1, 0, 0, 1]);
    expect(pool.status?.observedGeneration).toBe(1);
    expect(pool.status?.conditions?.map((item) => item.type)).toEqual(["MachinesUpToDate", "Paused"]);
    expect(bare.status).toBeUndefined();
  });

  it("read the user data Secret, the annotations, the paused condition and the versions of the pools of machine-pool-states as typed", () => {
    const pools = new Map(
      ofKind<Fixture>(fixtureSet("machine-pool-states"), "MachinePool").map((pool) => [
        pool.metadata.name.replace("freelens-capi-pool-states-", ""),
        pool,
      ]),
    );
    const provisioning = pools.get("provisioning");

    expect(pools.size).toBe(8);
    expect(provisioning?.spec.template.spec.bootstrap).toEqual({
      dataSecretName: "freelens-capi-pool-states-provisioning-user-data",
    });
    expect(provisioning?.status?.initialization).toEqual({
      bootstrapDataSecretCreated: true,
      infrastructureProvisioned: false,
    });
    expect([provisioning?.status?.replicas, provisioning?.status?.phase]).toEqual([undefined, "Provisioning"]);
    expect(pools.get("two-versions-b5n8k")?.status?.versions).toEqual([
      { replicas: 1, version: "v1.36.4" },
      { replicas: 1, version: "v1.37.0" },
    ]);
    expect([...pools.values()].map((pool) => pool.status?.phase).every((phase) => PHASES.includes(String(phase)))).toBe(
      true,
    );
  });

  it("reads a field that the types do not declare, a required one missing, and a value of another kind as misfits", () => {
    expect(misfits({ clusterName: "c", template: TEMPLATE, extra: 1 }, spec, "spec")).toEqual([
      "spec.extra: not declared",
    ]);
    expect(misfits({ template: { metadata: { labels: { a: 1 }, name: "n" } } }, spec, "spec")).toEqual([
      "spec.clusterName: required and missing",
      "spec.template.metadata.name: not declared",
      "spec.template.metadata.labels.a: number, not string",
      "spec.template.spec: required and missing",
    ]);
    expect(
      misfits(
        {
          phase: "Ready",
          nodeRefs: [{ name: "n", namespace: "default" }],
          versions: [{ replicas: 1 }],
          deprecated: { v1beta1: { readyReplicas: "1", unavailableReplicas: 1 } },
        },
        status,
        "status",
      ),
    ).toEqual([
      "status.nodeRefs[0].namespace: not declared",
      "status.versions[0].version: required and missing",
      "status.phase: Ready is not in the union",
      "status.deprecated.v1beta1.readyReplicas: string, not number",
    ]);
  });

  it("fit the input of the rule of MachinePool of SPEC-0003, and refuse what the schema requires missing", () => {
    const asInput = (pool: MachinePool): MachinePoolObject => pool;
    const asSpec = (value: MachinePoolSpec): MachinePoolObject["spec"] => value;
    const asStatus = (value: MachinePoolStatus): NonNullable<MachinePoolObject["status"]> => value;

    expect([asInput, asSpec, asStatus].every((fit) => typeof fit === "function")).toBe(true);

    // @ts-expect-error: a MachinePool names its Cluster (machinepool_types.go:69-73)
    const noCluster: MachinePoolSpec = { template: TEMPLATE };
    // @ts-expect-error: a MachinePool has the template of its Machines (machinepool_types.go:80-82)
    const noTemplate: MachinePoolSpec = { clusterName: "c" };
    // @ts-expect-error: a template has the spec of its Machines (machineset_types.go:266-269)
    const noSpec: MachineTemplateSpec = { metadata: { labels: {} } };
    // @ts-expect-error: a version of the status names itself (common_types.go:271-282)
    const noVersion: StatusVersion = { replicas: 1 };
    // @ts-expect-error: the phase is one of the enumeration of the schema (crd, `status.phase`)
    const noPhase: MachinePoolStatus = { phase: "Ready" };
    // A template with no metadata, and a node reference with no field: the schema requires neither.
    const bare: [MachineTemplateSpec, MachinePoolNodeReference] = [TEMPLATE, {}];

    expect([noCluster, noTemplate, noSpec, noVersion, noPhase, bare]).toHaveLength(6);
  });
});

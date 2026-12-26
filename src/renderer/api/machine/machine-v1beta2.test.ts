import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { Machine } from "./machine-v1beta2";

import type { MachineObject } from "../../../common/status/index";
import type {
  Bootstrap,
  Condition,
  ContractVersionedObjectReference,
  MachineAddress,
  MachineDeletionSpec,
  MachineReadinessGate,
  MachineSpec,
  MachineTaint,
  V1Beta1Condition,
} from "../types";
import type {
  MachineDeletionStatus,
  MachineDeprecatedStatus,
  MachineInitializationStatus,
  MachineNodeReference,
  MachineStatus,
  MachineV1Beta1DeprecatedStatus,
  NodeSwapStatus,
  NodeSystemInfo,
} from "./machine-v1beta2";

// The cases of SPEC-0008, "Tests", "Unit", `machine-v1beta2.test.ts`: the static metadata of the model, and its types,
// written from the schema of Cluster API v1.14.4 (core/config/crd/bases/cluster.x-k8s.io_machines.yaml), read against
// every Machine of the fixtures, and their fit with the input of the rule of Machine of SPEC-0003.

describe("the model of a Machine at v1beta2", () => {
  it("has the static metadata of the definition, and the title of the page (crd:9-19, 46-47; SPEC-0008, P10)", () => {
    expect(Machine.kind).toBe("Machine");
    expect(Machine.namespaced).toBe(true);
    expect(Machine.apiBase).toBe("/apis/cluster.x-k8s.io/v1beta2/machines");
    expect(Machine.crd).toEqual({
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      plural: "machines",
      singular: "machine",
      shortNames: ["ma"],
      title: "Machines",
    });
  });
});

// The shape of an interface, checked against it by the type check: every key of the interface, each required as the
// interface makes it, and the kind of its value. The test reads the Machines of the fixtures against it: a field that
// the interface does not declare, a required one missing, or a value of another kind fails it. The same helpers as
// `cluster-v1beta2.test.ts` has, for the kinds of a Machine.
type Shape =
  | "string"
  | "number"
  | "boolean"
  | { readonly list: Shape }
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

const reference = fields<ContractVersionedObjectReference>({
  kind: { required: true, value: "string" },
  name: { required: true, value: "string" },
  apiGroup: { required: true, value: "string" },
});

// The spec (api/core/v1beta2/machine_types.go:416-531, 781-795).
const spec = fields<MachineSpec>({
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

const condition = fields<Condition>({
  type: { required: true, value: "string" },
  status: { required: true, value: STATUS },
  observedGeneration: { required: false, value: "number" },
  lastTransitionTime: { required: true, value: "string" },
  reason: { required: true, value: "string" },
  message: { required: true, value: "string" },
});

// The eleven fields of `nodeInfo`, ten required (crd:1377-1441; SPEC-0008, fact 4), and `runningInUserNamespace` of
// v1.15 (cluster-api-v1.15.1:core/config/crd/bases/cluster.x-k8s.io_machines.yaml:1437-1439).
const nodeInfo = fields<NodeSystemInfo>({
  architecture: { required: true, value: "string" },
  bootID: { required: true, value: "string" },
  containerRuntimeVersion: { required: true, value: "string" },
  kernelVersion: { required: true, value: "string" },
  kubeProxyVersion: { required: true, value: "string" },
  kubeletVersion: { required: true, value: "string" },
  machineID: { required: true, value: "string" },
  operatingSystem: { required: true, value: "string" },
  osImage: { required: true, value: "string" },
  runningInUserNamespace: { required: false, value: "boolean" },
  swap: { required: false, value: fields<NodeSwapStatus>({ capacity: { required: false, value: "number" } }) },
  systemUUID: { required: true, value: "string" },
});

// The status (api/core/v1beta2/machine_types.go:556-755; api/core/v1beta2/common_types.go:308-335), and its `version` of
// v1.15 (cluster-api-v1.15.1:api/core/v1beta2/machine_types.go:604-609).
const status = fields<MachineStatus>({
  conditions: { required: false, value: listOf(condition) },
  initialization: {
    required: false,
    value: fields<MachineInitializationStatus>({
      infrastructureProvisioned: { required: false, value: "boolean" },
      bootstrapDataSecretCreated: { required: false, value: "boolean" },
    }),
  },
  nodeRef: { required: false, value: fields<MachineNodeReference>({ name: { required: true, value: "string" } }) },
  nodeInfo: { required: false, value: nodeInfo },
  version: { required: false, value: "string" },
  lastUpdated: { required: false, value: "string" },
  addresses: {
    required: false,
    value: listOf(
      fields<MachineAddress>({
        type: {
          required: true,
          value: { union: ["Hostname", "ExternalIP", "InternalIP", "ExternalDNS", "InternalDNS"] },
        },
        address: { required: true, value: "string" },
      }),
    ),
  },
  failureDomain: { required: false, value: "string" },
  phase: {
    required: false,
    value: {
      union: [
        "Pending",
        "Provisioning",
        "Provisioned",
        "Running",
        "Updating",
        "Deleting",
        "Deleted",
        "Failed",
        "Unknown",
      ],
    },
  },
  certificatesExpiryDate: { required: false, value: "string" },
  observedGeneration: { required: false, value: "number" },
  deletion: {
    required: false,
    value: fields<MachineDeletionStatus>({
      nodeDrainStartTime: { required: false, value: "string" },
      waitForNodeVolumeDetachStartTime: { required: false, value: "string" },
      waitForPreDrainHookStartTime: { required: false, value: "string" },
      waitForPreTerminateHookStartTime: { required: false, value: "string" },
    }),
  },
  deprecated: {
    required: false,
    value: fields<MachineDeprecatedStatus>({
      v1beta1: {
        required: false,
        value: fields<MachineV1Beta1DeprecatedStatus>({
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

type Fixture = { apiVersion: string; metadata: { name: string }; spec: MachineSpec; status?: MachineStatus };

describe("the types of a Machine", () => {
  it.each(STATES)("fit every Machine of %s, read at v1beta2: no field undeclared, no required one missing", (state) => {
    for (const machine of ofKind<Fixture>(fixtureSet(state), "Machine")) {
      expect(machine.apiVersion).toBe("cluster.x-k8s.io/v1beta2");
      expect([
        ...misfits(machine.spec, spec, "spec"),
        ...(machine.status === undefined ? [] : misfits(machine.status, status, "status")),
      ]).toEqual([]);
    }
  });

  it("read the Node, its info, the addresses by type, the certificates and the deletion of the fixtures as typed", () => {
    const [controlPlane] = ofKind<Fixture>(fixtureSet("healthy"), "Machine");
    const deleting = ofKind<Fixture>(fixtureSet("deleting"), "Machine").find(
      (machine) => machine.status?.phase === "Deleting",
    );

    expect(controlPlane.status?.nodeRef?.name).toBe(controlPlane.metadata.name);
    expect(Object.keys(controlPlane.status?.nodeInfo ?? {}).sort()).toEqual([
      "architecture",
      "bootID",
      "containerRuntimeVersion",
      "kernelVersion",
      "kubeProxyVersion",
      "kubeletVersion",
      "machineID",
      "operatingSystem",
      "osImage",
      "systemUUID",
    ]);
    expect(controlPlane.status?.nodeInfo?.kubeletVersion).toBe(controlPlane.spec.version);
    expect(controlPlane.status?.addresses?.map((address) => address.type)).toEqual([
      "Hostname",
      "InternalIP",
      "ExternalIP",
    ]);
    expect(typeof controlPlane.status?.certificatesExpiryDate).toBe("string");
    expect(typeof controlPlane.status?.lastUpdated).toBe("string");
    expect(controlPlane.spec.bootstrap.dataSecretName).toBe(controlPlane.metadata.name);
    expect(deleting?.status?.deletion).toEqual({ waitForPreTerminateHookStartTime: expect.any(String) });
    expect(deleting?.status?.deprecated?.v1beta1?.conditions?.length).toBeGreaterThan(0);
  });

  it("reads a field that the types do not declare, and a required one missing, as misfits", () => {
    const infrastructureRef = { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachine", name: "m" };

    expect(misfits({ clusterName: "c", bootstrap: {}, infrastructureRef, extra: 1 }, spec, "spec")).toEqual([
      "spec.extra: not declared",
    ]);
    expect(misfits({ bootstrap: {}, infrastructureRef }, spec, "spec")).toEqual([
      "spec.clusterName: required and missing",
    ]);
    expect(misfits({ nodeRef: {}, addresses: [{ type: "Other", address: "a" }] }, status, "status")).toEqual([
      "status.nodeRef.name: required and missing",
      "status.addresses[0].type: Other is not in the union",
    ]);
  });

  it("fit the input of the rule of Machine of SPEC-0003, and refuse what the schema requires missing", () => {
    const asInput = (machine: Machine): MachineObject => machine;
    const asSpec = (value: MachineSpec): MachineObject["spec"] => value;
    const asStatus = (value: MachineStatus): NonNullable<MachineObject["status"]> => value;
    const infrastructureRef = { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachine", name: "m" };

    expect([asInput, asSpec, asStatus].every((fit) => typeof fit === "function")).toBe(true);

    // @ts-expect-error: a Machine names its Cluster (machine_types.go:416-421)
    const noCluster: MachineSpec = { bootstrap: {}, infrastructureRef };
    // @ts-expect-error: a Machine has a bootstrap (machine_types.go:423-426)
    const noBootstrap: MachineSpec = { clusterName: "c", infrastructureRef };
    // @ts-expect-error: a Machine names its infrastructure machine (machine_types.go:428-431)
    const noInfrastructure: MachineSpec = { clusterName: "c", bootstrap: {} };
    // @ts-expect-error: a reference to a Node names it (machine_types.go:624-633)
    const noNode: MachineNodeReference = {};
    // @ts-expect-error: an address has a type (common_types.go:322-335)
    const noType: MachineAddress = { address: "a" };
    // @ts-expect-error: the info of a Node has its ten required fields (crd:1430-1441)
    const noKubelet: NodeSystemInfo = { architecture: "amd64" };

    expect([noCluster, noBootstrap, noInfrastructure, noNode, noType, noKubelet]).toHaveLength(6);
  });
});

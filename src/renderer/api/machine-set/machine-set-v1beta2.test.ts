import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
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
import { statusOf } from "../../../common/status/index";
import { MachineSet } from "./machine-set-v1beta2";

import type { MachineSetObject } from "../../../common/status/index";
import type { LabelSelector, MachineNamingSpec, StatusVersion } from "../types";
import type {
  MachineSetDeletionSpec,
  MachineSetDeprecatedStatus,
  MachineSetSpec,
  MachineSetStatus,
  MachineSetV1Beta1DeprecatedStatus,
} from "./machine-set-v1beta2";

// The cases of SPEC-0009, "Tests", "Unit", for the model of a MachineSet: its static metadata, and its types, written
// from the schema of Cluster API v1.14.4 (core/config/crd/bases/cluster.x-k8s.io_machinesets.yaml), read against every
// MachineSet of the fixtures, and their fit with the input of the rule of MachineSet of SPEC-0003.

describe("the model of a MachineSet at v1beta2", () => {
  it("has the static metadata of the definition, and the title of the page (SPEC-0009, The pages and their sidebar entries)", () => {
    expect(MachineSet.kind).toBe("MachineSet");
    expect(MachineSet.namespaced).toBe(true);
    expect(MachineSet.apiBase).toBe("/apis/cluster.x-k8s.io/v1beta2/machinesets");
    expect(MachineSet.crd).toEqual({
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      plural: "machinesets",
      singular: "machineset",
      shortNames: ["ms"],
      title: "Machine Sets",
    });
  });
});

// The spec (api/core/v1beta2/machineset_types.go:62-119). Its template is `MachineTemplateSpec`, the one of a
// MachinePool, whose test reads the template of every MachineSet of the fixtures against it.
const spec = fields<MachineSetSpec>({
  clusterName: { required: true, value: "string" },
  replicas: { required: false, value: "number" },
  selector: { required: true, value: LABEL_SELECTOR },
  template: { required: true, value: "object" },
  machineNaming: { required: false, value: MACHINE_NAMING },
  deletion: {
    required: false,
    value: fields<MachineSetDeletionSpec>({ order: { required: false, value: DELETION_ORDER } }),
  },
});

// The status (api/core/v1beta2/machineset_types.go:302-430).
const status = fields<MachineSetStatus>({
  conditions: { required: false, value: CONDITIONS },
  selector: { required: false, value: "string" },
  replicas: { required: false, value: "number" },
  readyReplicas: { required: false, value: "number" },
  availableReplicas: { required: false, value: "number" },
  upToDateReplicas: { required: false, value: "number" },
  versions: { required: false, value: VERSIONS },
  observedGeneration: { required: false, value: "number" },
  deprecated: {
    required: false,
    value: fields<MachineSetDeprecatedStatus>({
      v1beta1: {
        required: false,
        value: fields<MachineSetV1Beta1DeprecatedStatus>({
          conditions: { required: false, value: V1BETA1_CONDITIONS },
          failureReason: { required: false, value: "string" },
          failureMessage: { required: false, value: "string" },
          fullyLabeledReplicas: { required: false, value: "number" },
          readyReplicas: { required: false, value: "number" },
          availableReplicas: { required: false, value: "number" },
        }),
      },
    }),
  },
});

type Fixture = {
  apiVersion: string;
  metadata: { name: string };
  spec: MachineSetSpec;
  status?: MachineSetStatus;
};

function setOf(state: string, end = ""): Fixture {
  const found = ofKind<Fixture>(fixtureSet(state), "MachineSet").find((item) => item.metadata.name.endsWith(end));

  if (found === undefined) throw new Error(`no MachineSet ${end} in ${state}`);
  return found;
}

const TEMPLATE = {
  spec: {
    clusterName: "c",
    bootstrap: {},
    infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachineTemplate", name: "t" },
  },
};

describe("the types of a MachineSet", () => {
  // The sets that hold the kind alone, so that no case passes with nothing read.
  it.each(STATES.filter((state) => ofKind(fixtureSet(state), "MachineSet").length > 0))(
    "fit every MachineSet of %s, read at v1beta2: no field undeclared, no required one missing",
    (state) => {
      for (const set of ofKind<Fixture>(fixtureSet(state), "MachineSet")) {
        expect(set.apiVersion).toBe("cluster.x-k8s.io/v1beta2");
        expect([
          ...misfits(set.spec, spec, "spec"),
          ...(set.status === undefined ? [] : misfits(set.status, status, "status")),
        ]).toEqual([]);
      }
    },
  );

  it("read the spec and the status of the fixtures as typed: the selector, the counters, the versions and the deprecated block with its three counters", () => {
    const { spec: asked, status: read } = setOf("rolling-out", "-xkg62");
    const selector: LabelSelector = asked.selector;
    const versions: StatusVersion[] | undefined = read?.versions;
    const deprecated: MachineSetV1Beta1DeprecatedStatus | undefined = read?.deprecated?.v1beta1;

    expect([asked.clusterName, asked.replicas, asked.template.spec.version]).toEqual([
      "freelens-capi-rolling-out",
      2,
      "v1.37.0",
    ]);
    expect(selector.matchLabels?.["cluster.x-k8s.io/cluster-name"]).toBe("freelens-capi-rolling-out");
    expect(read?.selector).toMatch(/^cluster\.x-k8s\.io\/cluster-name=freelens-capi-rolling-out,/);
    expect([read?.replicas, read?.readyReplicas, read?.availableReplicas, read?.upToDateReplicas]).toEqual([
      2, 2, 2, 0,
    ]);
    expect(versions).toEqual([{ replicas: 2, version: "v1.37.0" }]);
    expect([
      deprecated?.fullyLabeledReplicas,
      deprecated?.readyReplicas,
      deprecated?.availableReplicas,
      deprecated?.failureReason,
      deprecated?.failureMessage,
    ]).toEqual([2, 2, 2, undefined, undefined]);
    expect(deprecated?.conditions?.map((item) => item.type)).toEqual([
      "Ready",
      "MachinesCreated",
      "MachinesReady",
      "Resized",
    ]);
    // One that counts no Machine writes no version, and the one with no status has none.
    expect(setOf("rollout-states", "-9tgkt").status?.versions).toBeUndefined();
    expect(setOf("no-status").status).toBeUndefined();
  });

  it("type the failure of the deprecated block, which the status model reads (SPEC-0003, P6)", () => {
    // No set of the fixtures holds a failure: the block of one with the two fields of its type
    // (machineset_types.go:371-408).
    const healthy = setOf("healthy");
    const failure: MachineSetV1Beta1DeprecatedStatus = {
      ...healthy.status?.deprecated?.v1beta1,
      failureReason: "InvalidConfiguration",
      failureMessage: "The template of the Machines is not valid",
    };
    const failed: MachineSetStatus = { ...healthy.status, deprecated: { v1beta1: failure } };
    const { notes } = statusOf({ ...healthy, status: failed } as unknown as MachineSetObject, { now: CAPTURE });

    expect(misfits(failed, status, "status")).toEqual([]);
    expect(notes.find((note) => note.code === "deprecated-failure")).toEqual({
      code: "deprecated-failure",
      reason: "InvalidConfiguration",
      message: "The template of the Machines is not valid",
    });
  });

  it("reads a field that the types do not declare, a required one missing, and a value of another kind as misfits", () => {
    expect(misfits({ clusterName: "c", selector: {}, template: TEMPLATE, paused: true }, spec, "spec")).toEqual([
      "spec.paused: not declared",
    ]);
    expect(misfits({ deletion: { order: "First" }, machineNaming: { template: 1 } }, spec, "spec")).toEqual([
      "spec.clusterName: required and missing",
      "spec.selector: required and missing",
      "spec.template: required and missing",
      "spec.machineNaming.template: number, not string",
      "spec.deletion.order: First is not in the union",
    ]);
    // A MachineSet has no phase, and its deprecated block no count of the unavailable Machines.
    expect(
      misfits(
        { phase: "Running", replicas: "2", deprecated: { v1beta1: { unavailableReplicas: 1 } } },
        status,
        "status",
      ),
    ).toEqual([
      "status.phase: not declared",
      "status.replicas: string, not number",
      "status.deprecated.v1beta1.unavailableReplicas: not declared",
    ]);
  });

  it("fit the input of the rule of MachineSet of SPEC-0003, and refuse what the schema requires missing", () => {
    const asInput = (set: MachineSet): MachineSetObject => set;
    const asSpec = (value: MachineSetSpec): MachineSetObject["spec"] => value;
    const asStatus = (value: MachineSetStatus): NonNullable<MachineSetObject["status"]> => value;

    expect([asInput, asSpec, asStatus].every((fit) => typeof fit === "function")).toBe(true);

    // @ts-expect-error: a MachineSet names its Cluster (machineset_types.go:63-67)
    const noCluster: MachineSetSpec = { selector: {}, template: TEMPLATE };
    // @ts-expect-error: a MachineSet has a selector (machineset_types.go:89-94)
    const noSelector: MachineSetSpec = { clusterName: "c", template: TEMPLATE };
    // @ts-expect-error: a MachineSet has the template of its Machines (machineset_types.go:96-100)
    const noTemplate: MachineSetSpec = { clusterName: "c", selector: {} };
    // @ts-expect-error: the order of a deletion is one of the enumeration of the schema (machineset_types.go:272-275)
    const noOrder: MachineSetDeletionSpec = { order: "First" };
    // @ts-expect-error: a MachineSet has no phase (machineset_types.go:302-351)
    const noPhase: MachineSetStatus = { phase: "Running" };
    // The smallest spec and the smallest status of the types, and a naming, a deletion and a deprecated block with no
    // field: the schema requires none of theirs.
    const bare: [MachineSetSpec, MachineSetStatus] = [{ clusterName: "c", selector: {}, template: TEMPLATE }, {}];
    const empty: [
      MachineNamingSpec,
      MachineSetDeletionSpec,
      MachineSetDeprecatedStatus,
      MachineSetV1Beta1DeprecatedStatus,
    ] = [{}, {}, {}, {}];

    expect([noCluster, noSelector, noTemplate, noOrder, noPhase, bare, empty]).toHaveLength(7);
  });
});

import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { definedVariableNamesOf, overrideNamesOf, variableNamesOf } from "./variable-names";

import type { KubeObjectData } from "../status/index";

// The cases of SPEC-0005, "Tests", "Unit", `variable-names.test.ts` (P20): the names of the variables of a Cluster and
// of the variables and the patches of its class, and never what a variable is set to or what a patch writes.

const HEALTHY = fixtureSet("healthy") as unknown as KubeObjectData[];
const [CLUSTER] = ofKind<KubeObjectData>(HEALTHY as never, "Cluster");
const [CLASS] = ofKind<KubeObjectData>(HEALTHY as never, "ClusterClass");
const NAMES = ["imageRepository", "etcdImageTag", "coreDNSImageTag", "podSecurityStandard"];

describe("the names of the variables and of the patches (P20)", () => {
  it("are those of the variables of the Cluster of healthy", () => {
    expect(variableNamesOf(CLUSTER)).toEqual({ variableNames: NAMES, patchNames: [] });
  });

  it("are those of the variables and of the patches of its class", () => {
    expect(variableNamesOf(CLASS)).toEqual({
      variableNames: NAMES,
      patchNames: ["imageRepository", "etcdImageTag", "coreDNSImageTag", "customImage", "podSecurityStandard"],
    });
  });

  it("hold nothing that a variable is set to or that a patch writes", () => {
    const cluster = structuredClone(CLUSTER) as KubeObjectData & { spec: any };
    const clusterClass = structuredClone(CLASS) as KubeObjectData & { spec: any };

    cluster.spec.topology.variables.push({
      name: "extraFiles",
      value: [{ path: "/etc/x", content: "planted-content" }],
    });
    clusterClass.spec.patches[0].definitions[0].jsonPatches[0].value = "planted-patch";

    const written = JSON.stringify([variableNamesOf(cluster), variableNamesOf(clusterClass)]);

    expect(written).not.toContain("planted-content");
    expect(written).not.toContain("planted-patch");
    // What the fixtures set podSecurityStandard to, and the path that the first patch of the class writes.
    expect(written).not.toContain("baseline");
    expect(written).not.toContain("/spec/template");
    expect(variableNamesOf(cluster).variableNames).toEqual([...NAMES, "extraFiles"]);
  });

  it("are each given once, and an entry with no name is left out", () => {
    const cluster = structuredClone(CLUSTER) as KubeObjectData & { spec: any };

    cluster.spec.topology.variables.push({ name: "imageRepository" }, { name: "" }, {});
    expect(variableNamesOf(cluster).variableNames).toEqual(NAMES);
  });

  it("are none for another kind, or for a kind of the same name in another group", () => {
    const [machine] = ofKind<KubeObjectData>(HEALTHY as never, "Machine");

    expect(variableNamesOf(machine)).toEqual({ variableNames: [], patchNames: [] });
    expect(variableNamesOf({ ...CLUSTER, apiVersion: "cluster.example.test/v1" })).toEqual({
      variableNames: [],
      patchNames: [],
    });
  });
});

// The names that SPEC-0012 adds (P1): the union of the variables of a class, and the overrides of the parts of a
// topology, from the class and the Cluster of `topology-states`, whose set plants `never-shown-` in what each holds.
const TOPOLOGY = fixtureSet("topology-states") as unknown as KubeObjectData[];
const [TOPOLOGY_CLUSTER] = ofKind<KubeObjectData>(TOPOLOGY as never, "Cluster");
const FULL = ofKind<KubeObjectData>(TOPOLOGY as never, "ClusterClass").find(
  ({ metadata }) => metadata.name === "topology-full",
) as KubeObjectData;

type Changed = KubeObjectData & { spec: any; status: any };

describe("the names of the variables that a class defines (SPEC-0012, P1)", () => {
  it("are those of its spec, then those that its status alone holds, each once", () => {
    expect(definedVariableNamesOf(FULL)).toEqual([
      "registryMirror",
      "nodeProfile",
      "controlPlanePort",
      "nodeBanner",
      "maintenance",
      "auditLevel",
    ]);
  });

  it("are those of the one of the two that holds any, without an entry with no name", () => {
    const clusterClass = structuredClone(FULL) as Changed;

    clusterClass.status.variables = [{ name: "fromStatus" }, { name: "" }, {}];
    delete clusterClass.spec.variables;
    expect(definedVariableNamesOf(clusterClass)).toEqual(["fromStatus"]);
    clusterClass.spec.variables = [{ name: "fromSpec" }];
    delete clusterClass.status;
    expect(definedVariableNamesOf(clusterClass)).toEqual(["fromSpec"]);
  });

  it("hold nothing that the class says of a variable", () => {
    expect(JSON.stringify(FULL)).toContain("never-shown-");
    expect(JSON.stringify(definedVariableNamesOf(FULL))).not.toContain("never-shown-");
  });

  it("are none for another kind, or for a kind of the same name in another group", () => {
    const { spec, status } = FULL as Changed;

    expect(definedVariableNamesOf({ ...TOPOLOGY_CLUSTER, spec, status } as KubeObjectData)).toEqual([]);
    expect(definedVariableNamesOf({ ...FULL, apiVersion: "cluster.example.test/v1" })).toEqual([]);
  });
});

describe("the names of the overrides of the parts of a topology (SPEC-0012, P1)", () => {
  const cluster = structuredClone(TOPOLOGY_CLUSTER) as Changed;
  const { topology } = cluster.spec;

  topology.controlPlane.variables = { overrides: [{ name: "nodeBanner", value: "never-shown-planted" }] };
  topology.workers.machinePools[0].variables = {
    overrides: [{ name: "nodeProfile", value: "never-shown-planted" }, { name: "nodeProfile" }, {}],
  };
  topology.workers.machineDeployments.push({ variables: { overrides: [{ name: "ofNoEntry" }] } });

  it("are those of the control plane and of each entry of the two lists, by the name of the entry", () => {
    expect(overrideNamesOf(cluster)).toEqual({
      controlPlane: ["nodeBanner"],
      machineDeployments: new Map([
        ["md-0", ["registryMirror"]],
        ["md-1", []],
      ]),
      machinePools: new Map([["mp-0", ["nodeProfile"]]]),
    });
  });

  it("hold nothing that an override holds", () => {
    const { controlPlane, machineDeployments, machinePools } = overrideNamesOf(cluster);

    expect(JSON.stringify(cluster)).toContain("never-shown-override-value");
    expect(JSON.stringify([controlPlane, [...machineDeployments], [...machinePools]])).not.toContain("never-shown-");
  });

  it("are none for a Cluster with no topology, for another kind and for another group", () => {
    const none = { controlPlane: [], machineDeployments: new Map(), machinePools: new Map() };

    expect(overrideNamesOf({ ...cluster, spec: {} } as KubeObjectData)).toEqual(none);
    expect(overrideNamesOf({ ...cluster, kind: "ClusterClass" })).toEqual(none);
    expect(overrideNamesOf({ ...cluster, apiVersion: "cluster.example.test/v1" })).toEqual(none);
  });
});

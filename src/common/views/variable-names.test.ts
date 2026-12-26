import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import {
  classPatchNamesOf,
  classVariableNamesOf,
  definedVariableNamesOf,
  overrideNamesOf,
  variableNamesOf,
} from "./variable-names";

import type { KubeObjectData } from "../status/index";

// The cases of SPEC-0005, "Tests", "Unit", `variable-names.test.ts` (P20): the names of the variables of a Cluster and
// of the variables and the patches of its class, and never what a variable is set to or what a patch writes.

const HEALTHY = fixtureSet("healthy") as unknown as KubeObjectData[];
const [CLUSTER] = ofKind<KubeObjectData>(HEALTHY as never, "Cluster");
const [CLASS] = ofKind<KubeObjectData>(HEALTHY as never, "ClusterClass");
const NAMES = ["imageRepository", "etcdImageTag", "coreDNSImageTag", "podSecurityStandard"];
const classNamesOf = (clusterClass: KubeObjectData) => ({
  variableNames: classVariableNamesOf(clusterClass).map(({ name }) => name),
  patchNames: classPatchNamesOf(clusterClass).map(({ name }) => name),
});

describe("the names of the variables and of the patches (P20)", () => {
  it("are those of the variables of the Cluster of healthy", () => {
    expect(variableNamesOf(CLUSTER)).toEqual({ variableNames: NAMES });
  });

  it("are those of the variables and of the patches of its class", () => {
    expect(classNamesOf(CLASS)).toEqual({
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

    const written = JSON.stringify([
      variableNamesOf(cluster),
      classVariableNamesOf(clusterClass),
      classPatchNamesOf(clusterClass),
    ]);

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

    // A Cluster holds its variables in its topology: a machine and a class that hold such a one have no names.
    for (const change of [
      { kind: machine.kind },
      { kind: "ClusterClass" },
      { apiVersion: "cluster.example.test/v1" },
    ]) {
      expect(variableNamesOf({ ...CLUSTER, ...change })).toEqual({ variableNames: [] });
    }
  });
});

// The cases of SPEC-0012, "Tests", "Unit", `variable-names.test.ts` (P1): the variables and the patches of a class, with
// the members that are a boolean, a word of a closed set or a name alone.

const STATES_SET = fixtureSet("topology-states");
const classNamed = (name: string) => {
  const found = ofKind<KubeObjectData>(STATES_SET, "ClusterClass").find((each) => each.metadata?.name === name);

  if (found === undefined) throw new Error(`no ClusterClass ${name}`);
  return found;
};

function classOf(spec: object, status: object = {}): KubeObjectData {
  return { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "ClusterClass", metadata: { name: "a" }, spec, status };
}

const schemaOf = (type: unknown) => ({ openAPIV3Schema: { type } });

describe("the variables of a class (SPEC-0012, P1)", () => {
  it("are those of its spec in its order, then those that its status alone holds, each once", () => {
    expect(classVariableNamesOf(classNamed("topology-full")).map(({ name, inSpec }) => [name, inSpec])).toEqual([
      ["registryMirror", true],
      ["nodeProfile", true],
      ["controlPlanePort", true],
      ["nodeBanner", true],
      ["maintenance", true],
      ["auditLevel", false],
    ]);
    expect(
      classVariableNamesOf(
        classOf(
          { variables: [{ name: "b" }, { name: "" }, {}, "text", { name: "a" }, { name: "b", required: true }] },
          { variables: [{ name: "a" }, { name: "c" }, { definitions: [] }] },
        ),
      ).map(({ name, inSpec, required }) => [name, inSpec, required]),
    ).toEqual([
      ["b", true, undefined],
      ["a", true, undefined],
      ["c", false, undefined],
    ]);
  });

  it("hold required, the type and the definitions of the status, with the conflict", () => {
    const [mirror, , port] = classVariableNamesOf(classNamed("topology-full"));

    expect(mirror).toEqual({
      name: "registryMirror",
      inSpec: true,
      required: true,
      type: "string",
      conflict: false,
      from: [{ from: "inline", required: true, type: "string" }],
    });
    expect(port.type).toBe("integer");
  });

  it("keep of a name of the status alone the required and the type of each of its definitions, apart from those of the spec", () => {
    const audit = classVariableNamesOf(classNamed("topology-full")).at(-1);

    expect(audit).toEqual({
      name: "auditLevel",
      inSpec: false,
      required: undefined,
      type: undefined,
      conflict: false,
      from: [{ from: "audit-policy", required: false, type: "string" }],
    });
  });

  it("hold the entries of a discovery that found a conflict, a variable that a patch alone defines among them, and those of an earlier one after a call that failed", () => {
    expect(
      classVariableNamesOf(classNamed("topology-conflict")).map(({ name, inSpec, conflict, from }) => [
        name,
        inSpec,
        conflict,
        from.map((each) => each.from),
      ]),
    ).toEqual([
      ["clusterSize", true, true, ["inline", "sizing"]],
      ["networkMode", true, true, ["inline", "sizing"]],
      [expect.any(String), false, false, ["sizing"]],
    ]);
    expect(
      classVariableNamesOf(classNamed("topology-call-failed"))
        .filter(({ inSpec }) => !inSpec)
        .map(({ from }) => from.map((each) => each.from)),
    ).toEqual([["inline"], ["placement"]]);
  });

  it.each(["object", "array", "string", "integer", "number", "boolean"])("give the type %s of a schema", (type) => {
    const [variable] = classVariableNamesOf(classOf({ variables: [{ name: "a", schema: schemaOf(type) }] }));

    expect(variable.type).toBe(type);
  });

  it.each([undefined, "", "null", "String", 1, ["string"]])("give no type for %j, which is none of the six", (type) => {
    const [variable] = classVariableNamesOf(
      classOf(
        { variables: [{ name: "a", schema: schemaOf(type) }] },
        { variables: [{ name: "a", definitions: [{ from: "inline", schema: schemaOf(type) }] }] },
      ),
    );

    expect([variable.type, variable.from[0].type]).toEqual([undefined, undefined]);
  });

  it.each([
    [true, true],
    [false, false],
    [undefined, undefined],
    ["true", undefined],
  ])("give required written as %j as %j", (written, required) => {
    const [variable] = classVariableNamesOf(classOf({ variables: [{ name: "a", required: written }] }));

    expect(variable.required).toBe(required);
  });

  it("have a conflict of true or false with an entry of the status, and none without one", () => {
    const names = ["a", "b", "c", "d"].map((name) => ({ name }));
    const status = [{ name: "a", definitionsConflict: true }, { name: "b", definitionsConflict: false }, { name: "c" }];

    expect(
      classVariableNamesOf(classOf({ variables: names }, { variables: status })).map((each) => each.conflict),
    ).toEqual([true, false, false, undefined]);
  });

  it("keep two definitions that differ, in required or in type, in their order, and leave out one that names no source", () => {
    const definitions = [
      { from: "inline", required: true, schema: schemaOf("string") },
      { from: "sizing", required: false, schema: schemaOf("integer") },
      { required: true },
    ];
    const [variable] = classVariableNamesOf(classOf({}, { variables: [{ name: "a", definitions }] }));

    expect(variable.from).toEqual([
      { from: "inline", required: true, type: "string" },
      { from: "sizing", required: false, type: "integer" },
    ]);
  });
});

describe("the patches of a class (SPEC-0012, P1)", () => {
  it("are given in the order in which they apply, with whether each has a condition, its form and what its selectors match", () => {
    const [banner, infrastructure, audit] = classPatchNamesOf(classNamed("topology-full"));
    const nothing = {
      controlPlane: false,
      infrastructureCluster: false,
      machineDeploymentClasses: [],
      machinePoolClasses: [],
    };

    expect(banner).toEqual({
      name: "node-banner",
      conditional: true,
      form: "inline",
      selectors: [
        {
          ...nothing,
          apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
          kind: "KubeadmControlPlaneTemplate",
          controlPlane: true,
        },
        {
          ...nothing,
          apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
          kind: "KubeadmConfigTemplate",
          machineDeploymentClasses: ["default-worker", "batch-worker"],
        },
      ],
    });
    expect(infrastructure).toMatchObject({ name: "infrastructure", conditional: false, form: "inline" });
    expect(infrastructure.selectors.map((each) => each.infrastructureCluster)).toEqual([true, false, false]);
    expect(infrastructure.selectors[2].machinePoolClasses).toEqual(["default-worker"]);
    expect(audit).toEqual({ name: "audit-policy", conditional: false, form: "external", selectors: [] });
  });

  it("have no form with neither definitions nor what is external", () => {
    expect(classPatchNamesOf(classOf({ patches: [{ name: "a" }, { name: "b", definitions: [] }] }))).toEqual([
      { name: "a", conditional: false, form: undefined, selectors: [] },
      { name: "b", conditional: false, form: undefined, selectors: [] },
    ]);
  });

  it("give the names of the classes as written, a pattern among them, and leave out one that is no text", () => {
    const names = ["workers", "*", "default-*", "*-workers", 1, ""];
    const matchResources = { machineDeploymentClass: { names }, machinePoolClass: { names: ["*"] } };
    const [patch] = classPatchNamesOf(
      classOf({ patches: [{ name: "a", definitions: [{ selector: { matchResources } }] }] }),
    );

    expect(patch.selectors[0]).toMatchObject({
      apiVersion: undefined,
      kind: undefined,
      machineDeploymentClasses: ["workers", "*", "default-*", "*-workers"],
      machinePoolClasses: ["*"],
    });
  });

  it("are none, as the variables, for another kind, or for a kind of the same name in another group", () => {
    for (const change of [{ kind: "Cluster" }, { apiVersion: "example.com/v1beta2" }]) {
      const other = { ...classNamed("topology-full"), ...change };

      expect([classVariableNamesOf(other), classPatchNamesOf(other)]).toEqual([[], []]);
    }
  });
});

describe("what the class holds beside those members (SPEC-0012, P1)", () => {
  // Every member of the two structs but those of the decision, with a marked text.
  const HELD = "never-shown";
  const schema = {
    openAPIV3Schema: {
      type: "string",
      description: HELD,
      default: HELD,
      example: HELD,
      enum: [HELD],
      pattern: HELD,
      properties: { [HELD]: { type: "string", default: HELD } },
      "x-kubernetes-validations": [{ rule: HELD, message: HELD }],
      "x-metadata": { labels: { a: HELD } },
    },
  };
  const variable = { name: "a", required: true, schema, deprecatedV1Beta1Metadata: { labels: { a: HELD } } };
  const marked = classOf(
    {
      variables: [variable],
      patches: [
        {
          name: "inline",
          description: HELD,
          enabledIf: `{{ ${HELD} }}`,
          definitions: [
            {
              selector: { apiVersion: "a/v1", kind: "ATemplate", matchResources: { controlPlane: true } },
              jsonPatches: [
                { op: "add", path: `/${HELD}`, value: HELD, valueFrom: { template: HELD, variable: HELD } },
              ],
            },
          ],
        },
        {
          name: "external",
          external: {
            generatePatchesExtension: HELD,
            validateTopologyExtension: HELD,
            discoverVariablesExtension: HELD,
            settings: { [HELD]: HELD },
          },
        },
      ],
    },
    { variables: [{ name: "a", definitionsConflict: false, definitions: [{ ...variable, from: "inline" }] }] },
  );

  it("is never in what the functions return, of made-up classes and of the fixtures", () => {
    for (const clusterClass of [marked, classNamed("topology-full")]) {
      const returned = JSON.stringify([classVariableNamesOf(clusterClass), classPatchNamesOf(clusterClass)]);

      expect(JSON.stringify(clusterClass)).toContain(HELD);
      expect(returned).toContain('"conditional":true');
      expect(returned).not.toContain(HELD);
    }
  });
});

// The names that SPEC-0012 adds (P1): the union of the variables of a class, and the overrides of the parts of a
// topology, from the class and the Cluster of `topology-states`, whose set plants `never-shown-` in what each holds.
const [TOPOLOGY_CLUSTER] = ofKind<KubeObjectData>(STATES_SET, "Cluster");
const FULL = classNamed("topology-full");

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

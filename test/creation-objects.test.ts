// What the steps of the form that creates a Cluster start from (SPEC-0024, "Tests"), with no cluster: that the scripts
// that apply them accept the objects, that the ClusterClass is ready and has a variable for each row of the table "The
// variables", and that each body that a step expects, written by hand, is the one that the form makes of what the step
// types.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { applyPlan, creationLevels, FIXTURES_FOLDER, readFixtureSet } from "../e2e/scripts/fixtures.mts";
import {
  bodyOf,
  CREATION_CLASS,
  CREATION_NAMESPACE,
  CREATION_PATCH,
  CREATION_POLICY,
  CREATION_POLICY_WORDS,
  CREATION_SET,
  CREATION_SET_LABELS,
  classWithVariables,
  creationObjects,
  creationPolicyObjects,
  creationVariables,
  FILLED_VALUES,
  LEAST_VALUES,
  PATCH_VARIABLE,
  POLICY_REGION,
  readyStatusOf,
  TYPED_ALONE,
  TYPED_VERSION,
  WRONG_VALUES,
} from "../integration/__tests__/creation-objects";
import { statusOf } from "../src/common/status/index";
import { clusterBodyOf, filledOf } from "../src/common/views/cluster-creation";
import { NOT_SET, topologyVariablesOf, variableFieldsOf, withText } from "../src/common/views/variable-schemas";
import { ofKind } from "./fixture-sets";
import { contextOf } from "./status-objects";

import type { KubeObjectData } from "../src/common/status/index";
import type { CreationFacts, CreationInput } from "../src/common/views/cluster-creation";
import type { VariableInput, VariableInputs } from "../src/common/views/variable-schemas";

const objects = creationObjects();
const [clusterClass] = ofKind<KubeObjectData>(objects, "ClusterClass");
const [resourceSet] = ofKind<KubeObjectData>(objects, "ClusterResourceSet");
const fields = variableFieldsOf(clusterClass);

type Fields = Record<string, unknown>;

const read = (items: readonly KubeObjectData[]) => ({ items, isLoading: false, unread: [] });
const FACTS: CreationFacts = {
  opened: { clusterClass: { namespace: CREATION_NAMESPACE, name: CREATION_CLASS } },
  clusterClasses: read([clusterClass]),
  clusters: read([]),
  clusterResourceSets: read([resourceSet]),
};

// What the steps type for a value: the JSON of an entry of a choice, the digits, the text, or the members.
function typed(name: string, value: unknown): VariableInput {
  const field = fields.find((each) => each.name === name);

  if (field === undefined) throw new Error(`No variable ${name}`);
  if (field.value === undefined) {
    const own = value as Fields;

    return (field.members ?? [])
      .filter((member) => member.name in own)
      .reduce((input, member) => withText(input, member, String(own[member.name]), member.name), NOT_SET);
  }
  return withText(NOT_SET, field.value, field.value.form === "text" ? String(value) : JSON.stringify(value));
}

const inputsOf = (values: readonly { readonly name: string; readonly [key: string]: unknown }[]): VariableInputs =>
  new Map(values.map(({ name, value }) => [name, typed(name, value)]));

function bodyOfForm(input: CreationInput) {
  return clusterBodyOf(filledOf(input, FACTS), FACTS, fields);
}

describe("the objects of the steps of the creation (SPEC-0024, Tests)", () => {
  it("go to a namespace of the scripts that no state holds, which accept them, the class before what it owns", () => {
    expect(ownNamespaceProblem(CREATION_NAMESPACE)).toBeUndefined();
    expect(new Set(objects.map((object) => object.metadata.namespace))).toEqual(new Set([CREATION_NAMESPACE]));
    expect(creationLevels(objects).map((level) => level.map((object) => object.kind))).toEqual([
      ["ClusterClass", "ClusterResourceSet"],
      ["DevClusterTemplate", "DevMachineTemplate", "KubeadmControlPlaneTemplate", "KubeadmConfigTemplate"],
    ]);
    expect(objects.flatMap((object) => applyPlan(object, 0).changes)).toEqual([]);
  });

  it("are new at each call, and so are the variables", () => {
    (creationObjects()[0].spec as { variables: unknown[] }).variables.length = 0;
    (creationVariables()[0].schema as { openAPIV3Schema: Fields }).openAPIV3Schema.type = "number";
    expect(creationObjects()).toEqual(objects);
  });

  it("name in the class every template that is among them, and no other", () => {
    const named = [...JSON.stringify(clusterClass.spec).matchAll(/"kind":"(\w+)","name":"([\w-]+)"/g)].map(
      ([, kind, name]) => `${kind} ${name}`,
    );

    expect([...new Set(named)].sort()).toEqual(
      objects
        .filter((object) => object.kind.endsWith("Template"))
        .map((object) => `${object.kind} ${object.metadata.name}`)
        .sort(),
    );
  });

  it("have a class that is ready at its generation, with every definition of its status in one entry of its name", () => {
    expect(statusOf(clusterClass, contextOf()).health.health).toBe("Healthy");

    const { conditions, observedGeneration, variables } = clusterClass.status as {
      conditions: Fields[];
      observedGeneration: number;
      variables: { name: string; definitions: Fields[]; definitionsConflict: boolean }[];
    };

    expect(observedGeneration).toBe(1);
    expect(conditions.find((condition) => condition.type === "VariablesReady")).toMatchObject({ status: "True" });
    expect(variables.map(({ name }) => name)).toEqual(
      [...creationVariables().map(({ name }) => String(name)), PATCH_VARIABLE].sort((one, other) =>
        one < other ? -1 : 1,
      ),
    );
    expect(
      variables.every(({ definitions, definitionsConflict }) => definitions.length === 1 && !definitionsConflict),
    ).toBe(true);
    expect(variables.find(({ name }) => name === PATCH_VARIABLE)?.definitions[0]).toMatchObject({
      from: CREATION_PATCH,
    });
  });

  it("have the status of a class of the fixtures once it is ready, at the generation that it is given", () => {
    const { variables, observedGeneration, conditions } = readyStatusOf(
      {
        variables: [
          { name: "b", required: true, schema: {} },
          { name: "a", schema: {} },
        ],
      },
      7,
    );

    expect(observedGeneration).toBe(7);
    expect(conditions.map((condition: Fields) => condition.observedGeneration)).toEqual([7, 7, 7]);
    expect(variables).toEqual([
      { name: "a", definitionsConflict: false, definitions: [{ from: "inline", required: false, schema: {} }] },
      { name: "b", definitionsConflict: false, definitions: [{ from: "inline", required: true, schema: {} }] },
    ]);

    // The members of the status that the project wrote for the class of `healthy`, but the copy of the older version.
    const captured = readFixtureSet(`${FIXTURES_FOLDER}/healthy`).find((object) => object.kind === "ClusterClass");

    expect([...Object.keys(clusterClass.status ?? {}), "deprecated"].sort()).toEqual(
      Object.keys(captured?.status ?? {}).sort(),
    );
  });

  it("have a variable for each row of the table The variables, that of a patch among them", () => {
    const formOf = (name: string) => {
      const field = fields.find((each) => each.name === name);

      return field?.value?.form ?? (field?.members ?? []).map((member) => `${member.name} ${member.form}`).join(", ");
    };

    expect(Object.fromEntries(fields.map(({ name }) => [name, formOf(name)]))).toEqual({
      region: "choice",
      maxPods: "number",
      tier: "text",
      cpuRatio: "number",
      debug: "choice",
      network: "cidr text, mtu number",
      zones: "json",
      tags: "json",
      window: "start number, end number",
      mirror: "json",
      notes: "text",
      [PATCH_VARIABLE]: "text",
    });
    expect(fields.filter(({ needed }) => needed).map(({ name }) => name)).toEqual(["region"]);
    expect(fields.find(({ name }) => name === PATCH_VARIABLE)?.from).toBe(CREATION_PATCH);
  });
});

describe("the bodies that the steps of the creation expect (SPEC-0024, D1, D2)", () => {
  it("are those that the form makes of a name, a version and the least variables, the rest filled by the class", () => {
    const input = { name: "a", version: TYPED_VERSION, variableInputs: inputsOf(LEAST_VALUES) };

    expect(bodyOfForm(input)).toEqual(bodyOf({ name: "a" }));
  });

  it("have a value for every variable but the one that stays empty, each as its field gives it, with the label of the set", () => {
    const input = {
      name: "a",
      version: TYPED_VERSION,
      variableInputs: inputsOf(FILLED_VALUES),
      sets: [CREATION_SET],
    };

    expect(bodyOfForm(input)).toEqual(bodyOf({ name: "a", labels: CREATION_SET_LABELS, values: FILLED_VALUES }));
    expect(FILLED_VALUES.map(({ name }) => name)).toEqual(
      fields.map(({ name }) => name).filter((name) => name !== "notes"),
    );
  });

  it("set every variable that has a default at its top, without which a create is Unchecked here (P10)", () => {
    const defaulted = creationVariables()
      .filter(({ schema }) => "default" in (schema as { openAPIV3Schema: Fields }).openAPIV3Schema)
      .map(({ name }) => name);

    expect(defaulted).toEqual(["maxPods", "tier"]);
    expect(LEAST_VALUES.map(({ name }) => name)).toEqual(["region", ...defaulted]);
  });
});

describe("what the steps of the creation do with the real project (SPEC-0024, R1, R2)", () => {
  const from = {
    apiVersion: clusterClass.apiVersion,
    kind: "ClusterClass",
    metadata: { name: "one", namespace: "default", uid: "u", resourceVersion: "4", labels: { a: "b" } },
    spec: { variables: [{ name: "own", required: false, schema: {} }], patches: [] },
    status: { observedGeneration: 3 },
  };

  it("copies a class with its own variables and those of the steps, and nothing that the API server wrote", () => {
    const copy = classWithVariables(from, "two");

    expect(copy).toEqual({
      apiVersion: clusterClass.apiVersion,
      kind: "ClusterClass",
      metadata: { name: "two", namespace: "default" },
      spec: { variables: [...from.spec.variables, ...creationVariables()], patches: [] },
    });
    expect(from.spec.variables).toHaveLength(1);
  });

  it("types one wrong value for each variable of the class, which the form takes as JSON", () => {
    expect(WRONG_VALUES.map(({ variable }) => variable)).toEqual(creationVariables().map(({ name }) => name));
    for (const { variable, json, member } of WRONG_VALUES) {
      const inputs: VariableInputs = new Map([[variable, { ...NOT_SET, asJson: true, form: "json", text: json }]]);
      const field = fields.find(({ name }) => name === variable);

      expect(topologyVariablesOf(fields, inputs).variables, variable).toEqual([
        { name: variable, value: JSON.parse(json) },
      ]);
      expect(field?.json.refuses?.(json), variable).toBeUndefined();
      if (member === undefined) continue;

      // Through the fields too: the form takes what is typed at the member, and leaves the refusal to the project.
      const own = field?.members?.find(({ name }) => name === member);

      expect(own, `${variable}.${member}`).toBeDefined();
      expect(own?.refuses?.(String(JSON.parse(json)[member])), `${variable}.${member}`).toBeUndefined();
    }
  });
});

describe("the policy of the steps of the creation (SPEC-0024, D4)", () => {
  const [policy, binding] = creationPolicyObjects();

  it("refuses a region that the class has, in the namespace of the steps alone, with words of its own", () => {
    const [region] = creationVariables() as { schema: { openAPIV3Schema: { enum: string[] } } }[];
    const { validations, matchConstraints } = policy.spec as {
      validations: { expression: string; message: string }[];
      matchConstraints: unknown;
    };

    expect(region.schema.openAPIV3Schema.enum).toContain(POLICY_REGION);
    expect(LEAST_VALUES[0].value).not.toBe(POLICY_REGION);
    expect(validations).toEqual([
      { expression: expect.stringContaining(`each.value == '${POLICY_REGION}'`), message: CREATION_POLICY_WORDS },
    ]);
    expect(matchConstraints).toEqual({
      resourceRules: [
        { apiGroups: ["cluster.x-k8s.io"], apiVersions: ["v1beta2"], operations: ["CREATE"], resources: ["clusters"] },
      ],
    });
    expect(binding.spec).toEqual({
      policyName: CREATION_POLICY,
      validationActions: ["Deny"],
      matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": CREATION_NAMESPACE } } },
    });
    expect([policy, binding].map(({ metadata }) => metadata.name)).toEqual([CREATION_POLICY, CREATION_POLICY]);
  });

  it("has a value typed in the form that no object and no body of another step holds", () => {
    expect(
      JSON.stringify([objects, creationPolicyObjects(), bodyOf({ name: "a", values: FILLED_VALUES })]),
    ).not.toContain(TYPED_ALONE);
    expect(TYPED_ALONE.length).toBeLessThanOrEqual(40);
  });
});

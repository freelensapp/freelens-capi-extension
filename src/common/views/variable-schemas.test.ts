import { describe, expect, it } from "vitest";
import {
  addedValuesOf,
  areVariablesChecked,
  isVariableSet,
  NOT_SET,
  topologyVariablesOf,
  variableFieldsOf,
  variablePathOf,
  variableProblemsOf,
  withJson,
} from "./variable-schemas";

import type { KubeObjectData } from "../status/index";
import type { VariableField, VariableInput } from "./variable-schemas";

// The variables of a class in the form that creates a Cluster (SPEC-0024, U2: P4 to P7, P10). A class here has what its
// status says of each variable, as the project writes it: the definitions sorted by name, each with its schema.

interface Variable {
  readonly name: string;
  readonly required?: boolean;
  readonly from?: string;
  readonly schema: unknown;
}

const metadata = { name: "quick-start", namespace: "default" };

function classWith(inSpec: readonly Variable[], inStatus: readonly Variable[] | undefined = inSpec): KubeObjectData {
  const entry = ({ required = false, schema }: Variable) => ({ required, schema: { openAPIV3Schema: schema } });

  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "ClusterClass",
    metadata,
    spec: { variables: inSpec.map((each) => ({ name: each.name, ...entry(each) })) },
    status: {
      variables: [...inStatus]
        .sort((one, other) => (one.name < other.name ? -1 : 1))
        .map((each) => ({
          name: each.name,
          definitionsConflict: false,
          definitions: [{ from: each.from ?? "inline", ...entry(each) }],
        })),
    },
  };
}

function fieldOf(schema: unknown, required = false): VariableField {
  return variableFieldsOf(classWith([{ name: "one", required, schema }]))[0];
}

const typed = (text: string): VariableInput => ({ ...NOT_SET, text });
const typedJson = (text: string): VariableInput => ({ ...NOT_SET, asJson: true, text });
const typedMembers = (members: Record<string, string>): VariableInput => ({
  ...NOT_SET,
  isSet: true,
  members: new Map(Object.entries(members)),
});
const wordsOf = (field: VariableField, input: VariableInput) =>
  variableProblemsOf([field], new Map([["one", input]])).map(({ words }) => words);
const sentOf = (field: VariableField, input: VariableInput) =>
  topologyVariablesOf([field], new Map([["one", input]])).variables?.map(({ value }) => value);

const STRING = { type: "string" };
const INTEGER = { type: "integer" };
const NETWORK = {
  type: "object",
  required: ["cidr"],
  properties: {
    cidr: { type: "string", format: "cidr" },
    mtu: { type: "integer", default: 1500, minimum: 500 },
    debug: { type: "boolean" },
  },
};
const LARGEST = "9007199254740991";
const TOO_LARGE = "Too large to be written exactly here.";

describe("the variables of a class (P5, F10)", () => {
  it("come in the order of the spec, then those of the status alone, each of these with its patch", () => {
    const zones = { name: "zones", schema: STRING };
    const region = { name: "region", schema: STRING };
    const fields = variableFieldsOf(
      classWith(
        [zones, region],
        [region, zones, { name: "tier", from: "tiers", schema: STRING }, { name: "a-part", from: "parts", schema: {} }],
      ),
    );

    expect(fields.map(({ name, from }) => [name, from])).toEqual([
      ["zones", undefined],
      ["region", undefined],
      ["a-part", "parts"],
      ["tier", "tiers"],
    ]);
  });

  it("name no patch for one that the status alone still has of the spec", () => {
    expect(variableFieldsOf(classWith([], [{ name: "gone", schema: STRING }]))[0]).not.toHaveProperty("from");
  });

  it("are those of the status where the two differ, and those of the spec with no status", () => {
    const inSpec = [{ name: "one", schema: STRING }];

    expect(variableFieldsOf(classWith(inSpec, [{ name: "one", schema: INTEGER }]))[0].value?.form).toBe("number");
    expect(variableFieldsOf({ ...classWith(inSpec), status: undefined })[0].value?.form).toBe("text");
  });

  it("have the first of the definitions of a name", () => {
    const clusterClass = classWith([]);
    const definition = (from: string, type: string) => ({
      from,
      required: false,
      schema: { openAPIV3Schema: { type } },
    });
    const definitions = [definition("first", "integer"), definition("second", "string")];
    const [field] = variableFieldsOf({ ...clusterClass, status: { variables: [{ name: "one", definitions }] } });

    expect([field.from, field.value?.form]).toEqual(["first", "number"]);
  });

  it("are none for a class with no variable", () => {
    expect(variableFieldsOf({ ...classWith([]), spec: {}, status: {} })).toEqual([]);
  });

  it("throw nothing on a schema whose members have another type", () => {
    const wrong = {
      type: "string",
      description: 5,
      enum: "one",
      minLength: "2",
      maxLength: {},
      pattern: [],
      format: 1,
      "x-kubernetes-validations": [3, {}, { rule: "" }],
    };

    expect(fieldOf(wrong).value).toMatchObject({ form: "text", limits: [], notSet: "Left empty: not set" });
    expect(fieldOf(wrong).value?.description).toBeUndefined();
    expect(fieldOf({ type: "integer", minimum: "1", maximum: null, exclusiveMinimum: 5 }).value?.limits).toEqual([]);
    expect(fieldOf({ type: "object", properties: { a: 5 } }).value?.why).toBe(
      "No type in its member a: write it as JSON.",
    );
    expect(fieldOf({ type: "object", properties: [], required: "a" }).value?.form).toBe("json");
    expect(fieldOf("a text").value?.why).toBe("No type: write it as JSON.");
    expect(variableFieldsOf({ ...classWith([]), spec: { variables: "none" }, status: 3 })).toEqual([]);
    expect(variableFieldsOf({ ...classWith([]), spec: { variables: [4, { schema: {} }] } })).toEqual([]);
  });
});

describe("the field of a schema (P5, the closed list)", () => {
  // Each of the 30 keywords of a schema of `v1.15.1` beside a type that a field can draw, but for `type` itself.
  const DRAWN: readonly (readonly [string, unknown])[] = [
    ["description", "Where it runs"],
    ["example", "a"],
    ["default", "a"],
    ["enum", ["a"]],
    ["minLength", 1],
    ["maxLength", 5],
    ["minimum", 1],
    ["maximum", 5],
    ["exclusiveMinimum", true],
    ["exclusiveMaximum", true],
    ["pattern", "^a$"],
    ["format", "cidr"],
    ["x-kubernetes-validations", [{ rule: "self != 'b'" }]],
    ["x-metadata", { labels: { a: "b" } }],
  ];
  const AS_JSON: readonly (readonly [string, unknown, string])[] = [
    ["properties", { a: STRING }, "It uses properties"],
    ["additionalProperties", STRING, "It uses additionalProperties"],
    ["maxProperties", 2, "It uses maxProperties"],
    ["minProperties", 1, "It uses minProperties"],
    ["required", ["a"], "It uses required"],
    ["items", STRING, "It uses items"],
    ["maxItems", 2, "It uses maxItems"],
    ["minItems", 1, "It uses minItems"],
    ["uniqueItems", false, "It uses uniqueItems"],
    ["x-kubernetes-preserve-unknown-fields", true, "It uses x-kubernetes-preserve-unknown-fields"],
    ["x-kubernetes-int-or-string", true, "It uses x-kubernetes-int-or-string"],
    ["allOf", [STRING], "A combination of schemas"],
    ["oneOf", [STRING], "A combination of schemas"],
    ["anyOf", [STRING], "A combination of schemas"],
    ["not", { enum: ["b"] }, "A combination of schemas"],
    ["x-kubernetes-of-a-later-release", 1, "It uses x-kubernetes-of-a-later-release"],
  ];
  const memberOf = (schema: unknown) => fieldOf({ type: "object", properties: { part: schema } });

  it("counts here the 30 keywords of the project, and one that nobody knows", () => {
    expect(new Set(["type", ...DRAWN.map(([key]) => key), ...AS_JSON.map(([key]) => key)]).size).toBe(31);
  });

  it.each(DRAWN)("is one of its type with the keyword %s, alone and in a member", (keyword, value) => {
    const form = keyword === "enum" ? "choice" : "text";

    expect(fieldOf({ type: "string", [keyword]: value }).value).toMatchObject({ form });
    expect(fieldOf({ type: "string", [keyword]: value }).value).not.toHaveProperty("why");
    expect(memberOf({ type: "string", [keyword]: value }).members).toMatchObject([{ name: "part", form }]);
  });

  it.each(AS_JSON)("takes JSON with the keyword %s, alone and in a member, and says why", (keyword, value, why) => {
    const field = fieldOf({ type: "string", [keyword]: value });
    const member = memberOf({ type: "string", [keyword]: value });

    expect(field.value).toMatchObject({ form: "json", why: `${why}: write it as JSON.` });
    expect(member.members).toBeUndefined();
    expect(member.value).toMatchObject({ form: "json", why: `${why} in its member part: write it as JSON.` });
  });

  it("leaves out a keyword that is null", () => {
    expect(fieldOf({ type: "string", items: null, default: null }).value).toMatchObject({
      form: "text",
      notSet: "Left empty: not set",
    });
  });

  it.each([
    [{ type: "array", items: STRING, minItems: 1 }, "A list"],
    [{ type: "object", additionalProperties: STRING, maxProperties: 3 }, "A map"],
    [{ type: "object" }, "An object with no members of its own"],
    [{ type: "object", properties: {} }, "An object with no members of its own"],
    [{ type: "object", "x-kubernetes-preserve-unknown-fields": true }, "It uses x-kubernetes-preserve-unknown-fields"],
    [{ type: "object", properties: { a: STRING }, additionalProperties: STRING }, "It uses additionalProperties"],
    [{ type: "object", properties: { a: STRING }, enum: [{ a: "b" }] }, "It uses enum"],
    [{ type: "object", properties: { a: NETWORK } }, "An object in its member a"],
    [{ type: "object", properties: { a: { type: "object", additionalProperties: STRING } } }, "A map in its member a"],
    [{ type: "object", properties: { b: STRING, a: { type: "array" } } }, "A list in its member a"],
    [{ description: "of no type" }, "No type"],
    [{ type: "null" }, "A type that is not known here"],
  ])("takes JSON for %j: %s", (schema, why) => {
    const field = fieldOf(schema);

    expect(field.value).toMatchObject({ form: "json", why: `${why}: write it as JSON.` });
    expect(field.value).toBe(field.json);
    expect(field.members).toBeUndefined();
  });

  it("is a text, a number or a choice by its type", () => {
    expect(["string", "integer", "number", "boolean"].map((type) => fieldOf({ type }).value?.form)).toEqual([
      "text",
      "number",
      "number",
      "choice",
    ]);
    expect(fieldOf({ type: "boolean" }).value?.choices).toEqual([
      { label: "true", json: "true" },
      { label: "false", json: "false" },
    ]);
  });

  it("is a choice of the entries of an enum, each once, and one that looks like another value between quotes", () => {
    expect(fieldOf({ type: "string", enum: ["us-east", "1", "true", "", "us-east"] }).value?.choices).toEqual([
      { label: "us-east", json: '"us-east"' },
      { label: '"1"', json: '"1"' },
      { label: '"true"', json: '"true"' },
      { label: '""', json: '""' },
    ]);
    expect(fieldOf({ type: "integer", enum: [1, 3, null] }).value?.choices).toEqual([
      { label: "1", json: "1" },
      { label: "3", json: "3" },
      { label: "null", json: "null" },
    ]);
    expect(fieldOf({ type: "boolean", enum: [true] }).value?.choices).toEqual([{ label: "true", json: "true" }]);
    expect(fieldOf({ type: "string", enum: [] }).value?.form).toBe("text");
  });

  it("is one for each member of an object, in their order, with what each says of itself", () => {
    const field = fieldOf(NETWORK);

    expect(field.value).toBeUndefined();
    expect(field.members?.map(({ name, form, needed, notSet }) => [name, form, needed, notSet])).toEqual([
      ["cidr", "text", true, "Left empty: not set"],
      ["mtu", "number", false, "Left empty: 1500"],
      ["debug", "choice", false, "Left empty: not set"],
    ]);
  });

  it("has the description and the example of the class, that of the field of JSON as JSON", () => {
    const field = fieldOf({ type: "string", description: "Where <b>it</b> runs\nand why", example: "us-east" });

    expect(field.value).toMatchObject({ description: "Where <b>it</b> runs\nand why", example: "us-east" });
    expect(field.json).toMatchObject({ description: "Where <b>it</b> runs\nand why", example: '"us-east"' });
    expect(fieldOf({ type: "array", example: ["a"] }).json.example).toBe('["a"]');
    expect(fieldOf({ type: "boolean", example: false }).value?.example).toBe("false");
  });
});

describe("the limits, as words", () => {
  it.each([
    [{ type: "integer", minimum: 10, maximum: 250 }, ["From 10 to 250"]],
    [{ type: "integer", minimum: 0 }, ["At least 0"]],
    [{ type: "number", maximum: 0.5 }, ["At most 0.5"]],
    [{ type: "integer", minimum: 1, exclusiveMinimum: true, maximum: 5 }, ["More than 1", "At most 5"]],
    [{ type: "integer", minimum: 1, maximum: 5, exclusiveMaximum: true }, ["At least 1", "Less than 5"]],
    [{ type: "integer", exclusiveMinimum: true }, []],
    [{ type: "string", maxLength: 20 }, ["At most 20 characters"]],
    [{ type: "string", minLength: 1 }, ["At least 1 character"]],
    [{ type: "string", minLength: 2, maxLength: 20 }, ["From 2 to 20 characters"]],
    [{ type: "string", minLength: 0, maxLength: 20 }, ["At most 20 characters"]],
    // The project checks no number of a text, and no length of a number.
    [{ type: "string", minimum: 3 }, []],
    [{ type: "integer", maxLength: 3 }, []],
    [
      {
        type: "string",
        pattern: "^[a-z]+$",
        format: "cidr",
        maxLength: 5,
        "x-kubernetes-validations": [{ rule: "self != 'a'", message: "not a" }, { rule: "self != 'b'" }],
      },
      ["At most 5 characters", "Matches ^[a-z]+$", "Format cidr", "not a", "self != 'b'"],
    ],
  ])("are of %j", (schema, limits) => {
    expect(fieldOf(schema).value?.limits).toEqual(limits);
    expect(fieldOf(schema).json.limits).toEqual(limits);
  });
});

describe("not set, empty and the default (P6, F11)", () => {
  const OBJECT = { type: "object", properties: { a: STRING } };

  it.each([
    ["string", STRING, "us-east", "us-east"],
    ["integer", INTEGER, 110, "110"],
    ["number", { type: "number" }, 0, "0"],
    ["boolean", { type: "boolean" }, false, "false"],
    ["enum", { type: "string", enum: ["a", "b"] }, "a", "a"],
    ["object", OBJECT, { a: "b" }, '{"a":"b"}'],
    ["list", { type: "array" }, [], "[]"],
  ])("are three states of a %s", (_type, schema, preset, words) => {
    const states = [
      fieldOf(schema, true),
      fieldOf({ ...schema, default: preset }, true),
      fieldOf(schema),
      fieldOf({ ...schema, default: preset }),
    ];
    const missing = "members" in states[0] ? [] : ["The class requires it."];

    expect(states.map(({ needed }) => needed)).toEqual([true, false, false, false]);
    expect(states.map(({ json }) => json.notSet)).toEqual([
      "Left empty: not set",
      `Left empty: ${words}`,
      "Left empty: not set",
      `Left empty: ${words}`,
    ]);
    expect(states.map((field) => wordsOf(field, NOT_SET))).toEqual([missing, [], [], []]);
    expect(states.map((field) => sentOf(field, NOT_SET))).toEqual([
      "members" in states[0] ? [{}] : undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("say an empty text by its name", () => {
    expect(fieldOf({ type: "string", default: "" }).value?.notSet).toBe("Left empty: an empty text");
    expect(fieldOf({ type: "string", default: "" }, true).needed).toBe(false);
  });

  it("send no member when nothing is set, and else what is, in the order of the class", () => {
    const fields = variableFieldsOf(classWith(["c", "a", "b"].map((name) => ({ name, schema: INTEGER }))));

    expect(topologyVariablesOf(fields, new Map())).toEqual({});
    expect(
      topologyVariablesOf(
        fields,
        new Map([
          ["a", typed("1")],
          ["gone", typed("9")],
          ["b", typed(" ")],
          ["c", typed("3")],
        ]),
      ),
    ).toEqual({
      variables: [
        { name: "c", value: 3 },
        { name: "a", value: 1 },
      ],
    });
  });

  it("send each value with its type", () => {
    expect(sentOf(fieldOf(STRING), typed("7"))).toEqual(["7"]);
    expect(sentOf(fieldOf(STRING), typed(" "))).toEqual([" "]);
    expect(sentOf(fieldOf(INTEGER), typed(" 7 "))).toEqual([7]);
    expect(sentOf(fieldOf({ type: "boolean" }), typed("false"))).toEqual([false]);
    expect(sentOf(fieldOf({ type: "string", enum: ["1"] }), typed('"1"'))).toEqual(["1"]);
    expect(sentOf(fieldOf({ type: "string", enum: [1, null] }), typed("null"))).toEqual([null]);
    expect(sentOf(fieldOf({ type: "array" }), typed('["a", 1]'))).toEqual([["a", 1]]);
    expect(sentOf(fieldOf({ type: "array" }), typed("null"))).toEqual([null]);
    expect(sentOf(fieldOf(STRING), typedJson('""'))).toEqual([""]);
    expect(sentOf(fieldOf(STRING), typedJson(" "))).toBeUndefined();
  });

  it("send an object with the members that are set alone, {} with none, and nothing while its box is clear", () => {
    expect(sentOf(fieldOf(NETWORK), typedMembers({ cidr: "10.0.0.0/8", mtu: "", gone: "1" }))).toEqual([
      { cidr: "10.0.0.0/8" },
    ]);
    expect(sentOf(fieldOf(NETWORK), typedMembers({}))).toEqual([{}]);
    expect(sentOf(fieldOf(NETWORK), { ...typedMembers({ mtu: "1500" }), isSet: false })).toBeUndefined();
    expect(sentOf(fieldOf(NETWORK, true), { ...typedMembers({ mtu: "1500" }), isSet: false })).toEqual([{ mtu: 1500 }]);
  });

  it("give a 0 for a -0, at any depth, as the request writes it", () => {
    // `toEqual` tells one from the other.
    expect(sentOf(fieldOf(INTEGER), typed("-0"))).toEqual([0]);
    expect(sentOf(fieldOf({ type: "array" }), typed('[-0,{"a":-0.0}]'))).toEqual([[0, { a: 0 }]]);
  });

  it("give a value that the form refuses as it was typed, for the object beside the form", () => {
    expect(sentOf(fieldOf(INTEGER), typed("ten"))).toEqual(["ten"]);
    expect(sentOf(fieldOf(INTEGER), typed("9007199254740993"))).toEqual(["9007199254740993"]);
    expect(sentOf(fieldOf({ type: "array" }), typed("[9007199254740993]"))).toEqual(["[9007199254740993]"]);
    expect(sentOf(fieldOf({ type: "array" }), typed("[1,"))).toEqual(["[1,"]);
    expect(sentOf(fieldOf({ type: "boolean" }), typed("yes"))).toEqual(["yes"]);
  });

  it("count a variable as set by what is sent of it", () => {
    expect(isVariableSet(fieldOf(STRING))).toBe(false);
    expect(isVariableSet(fieldOf(STRING), typed("a"))).toBe(true);
    expect(isVariableSet(fieldOf(NETWORK), typedMembers({}))).toBe(true);
    expect(isVariableSet(fieldOf(NETWORK), typedJson(""))).toBe(false);
    expect(isVariableSet(fieldOf(NETWORK, true))).toBe(true);
  });
});

describe("what the form refuses in a variable (P7, F12)", () => {
  const RANGE = { type: "integer", minimum: 10, maximum: 250 };
  const BETWEEN = { type: "number", minimum: 1, exclusiveMinimum: true, maximum: 5, exclusiveMaximum: true };

  it.each([
    [RANGE, "10", []],
    [RANGE, "250", []],
    [RANGE, "10.0", []],
    [RANGE, "9", ["From 10 to 250."]],
    [RANGE, "251", ["From 10 to 250."]],
    [RANGE, "12.5", ["Write a whole number. From 10 to 250."]],
    [RANGE, "ten", ["Write a whole number. From 10 to 250."]],
    [INTEGER, "-3", []],
    [INTEGER, "0x10", ["Write a whole number."]],
    [INTEGER, "007", ["Write a whole number."]],
    [INTEGER, "+1", ["Write a whole number."]],
    [{ type: "number" }, "1e3", []],
    [{ type: "number" }, "1E+3", []],
    [{ type: "number" }, "-0.25", []],
    [{ type: "number" }, ".5", ["Write a number."]],
    [{ type: "number" }, "Infinity", ["Write a number."]],
    [BETWEEN, "1", ["More than 1."]],
    [BETWEEN, "1.01", []],
    [BETWEEN, "4.99", []],
    [BETWEEN, "5", ["Less than 5."]],
    [{ type: "integer", minimum: 3 }, "2", ["At least 3."]],
    [{ type: "integer", minimum: 3 }, "3", []],
    [{ type: "integer", maximum: 3 }, "4", ["At most 3."]],
    [{ type: "integer", maximum: 3 }, "3", []],
    [INTEGER, LARGEST, []],
    [INTEGER, `-${LARGEST}`, []],
    [INTEGER, "9007199254740992", [TOO_LARGE]],
    [INTEGER, "-9007199254740992", [TOO_LARGE]],
    [INTEGER, "1e400", [TOO_LARGE]],
    [{ type: "number" }, "9007199254740993", [TOO_LARGE]],
  ])("is, of the number of %j typed as %s, %j", (schema, text, words) => {
    expect(wordsOf(fieldOf(schema), typed(text))).toEqual(words);
  });

  it("is a length out of its limits, which counts a character beyond 16 bits once", () => {
    const field = fieldOf({ type: "string", minLength: 2, maxLength: 3 });
    const ROCKET = "\u{1F680}";

    expect(wordsOf(field, typed(ROCKET.repeat(3)))).toEqual([]);
    expect(wordsOf(field, typed(ROCKET.repeat(4)))).toEqual(["From 2 to 3 characters."]);
    expect(wordsOf(field, typed(ROCKET))).toEqual(["From 2 to 3 characters."]);
    expect(wordsOf(field, typed("ab"))).toEqual([]);
  });

  it("is no pattern, no format and no rule, which the cluster checks", () => {
    const rules = [{ rule: "self == 'b'", message: "only b" }];

    expect(
      wordsOf(fieldOf({ ...STRING, pattern: "^b$", format: "cidr", "x-kubernetes-validations": rules }), typed("a")),
    ).toEqual([]);
  });

  it.each([
    ["[1, 2", ["This is not JSON. A text goes between double quotes."]],
    ["us-east", ["This is not JSON. A text goes between double quotes."]],
    ["[]", []],
    ["null", []],
    [`{"a":[{"b":${LARGEST}}]}`, []],
    ['{"a":[{"b":9007199254740992}]}', [TOO_LARGE]],
    ["-9007199254740993", [TOO_LARGE]],
    ["[1e400]", [TOO_LARGE]],
    ['["9007199254740993", 1.5]', []],
  ])("is, of the JSON %s, %j", (text, words) => {
    expect(wordsOf(fieldOf({ type: "array" }), typed(text))).toEqual(words);
    expect(wordsOf(fieldOf(RANGE), typedJson(text))).toEqual(words);
  });

  it("leaves in JSON the limits to the cluster, the way out of a check that is wrong", () => {
    expect(wordsOf(fieldOf(RANGE), typedJson("5"))).toEqual([]);
  });

  it("is a choice that is none of its entries, typed for a class that had another field of the name (P4)", () => {
    const field = fieldOf({ type: "string", enum: ["a"] });

    expect(wordsOf(field, typed("a"))).toEqual(["Choose one of its values."]);
    expect(wordsOf(field, typed('"a"'))).toEqual([]);
    expect(wordsOf(fieldOf({ type: "integer", enum: [2 ** 53] }), typed("9007199254740992"))).toEqual([TOO_LARGE]);
  });

  it("is a member of an object that is set, each at its place", () => {
    const field = fieldOf(NETWORK);
    const problemsOf = (input: VariableInput) => variableProblemsOf([field], new Map([["one", input]]));

    expect(problemsOf(NOT_SET)).toEqual([]);
    expect(problemsOf(typedMembers({ mtu: "5" }))).toEqual([
      { variable: "one", member: "cidr", words: "The class requires it.", isMissing: true },
      { variable: "one", member: "mtu", words: "At least 500.", isMissing: false },
    ]);
    expect(problemsOf(typedMembers({ cidr: "10.0.0.0/8" }))).toEqual([]);
    expect(variableProblemsOf([fieldOf(NETWORK, true)], new Map())).toMatchObject([
      { member: "cidr", isMissing: true },
    ]);
  });

  it("comes in the order of the class, one for each field, with whether nothing was typed", () => {
    const fields = variableFieldsOf(
      classWith([
        { name: "zones", required: true, schema: { type: "array" } },
        { name: "max", schema: RANGE },
        { name: "region", required: true, schema: STRING },
      ]),
    );

    expect(
      variableProblemsOf(
        fields,
        new Map([
          ["max", typed("5")],
          ["zones", typed("  ")],
          ["gone", typed("[")],
        ]),
      ),
    ).toEqual([
      { variable: "zones", words: "The class requires it.", isMissing: true },
      { variable: "max", words: "From 10 to 250.", isMissing: false },
      { variable: "region", words: "The class requires it.", isMissing: true },
    ]);
  });
});

describe('"as JSON", there and back', () => {
  it.each([
    ["a text", STRING, typed('a "b"'), '"a \\"b\\""'],
    ["a number", INTEGER, typed("12"), "12"],
    ["true and false", { type: "boolean" }, typed("false"), "false"],
    ["an entry", { type: "string", enum: ["1", "2"] }, typed('"2"'), '"2"'],
    ["an object", NETWORK, typedMembers({ cidr: "a", mtu: "9", debug: "true" }), undefined],
    ["an empty object", NETWORK, typedMembers({}), "{}"],
    ["what is not set", STRING, NOT_SET, ""],
    ["an object that is not set", NETWORK, NOT_SET, ""],
  ])("keeps %s", (_what, schema, input, text) => {
    const field = fieldOf(schema);
    const there = withJson(field, input, true);

    expect(there).toEqual(typedJson(text ?? '{\n  "cidr": "a",\n  "mtu": 9,\n  "debug": true\n}'));
    expect(sentOf(field, there)).toEqual(sentOf(field, input));
    expect(withJson(field, there, false)).toEqual(input);
  });

  it("keeps what is no number yet, as it was typed", () => {
    expect(withJson(fieldOf(INTEGER), typed("12a"), true).text).toBe("12a");
    expect(withJson(fieldOf(INTEGER), typed("9007199254740993"), true).text).toBe("9007199254740993");
    expect(JSON.parse(withJson(fieldOf(NETWORK), typedMembers({ mtu: "9007199254740993" }), true).text)).toEqual({
      mtu: "9007199254740993",
    });
  });

  it.each([
    ["a text that is empty", STRING, '""'],
    ["a text of two lines", STRING, '"a\\nb"'],
    ["a number for a text", STRING, "5"],
    ["a text for a number", INTEGER, '"5"'],
    ["a number that would be rounded", INTEGER, "9007199254740993"],
    ["null", STRING, "null"],
    ["no entry of the enum", { type: "string", enum: ["a"] }, '"b"'],
    ["no JSON", STRING, "[1,"],
    ["a list for an object", NETWORK, "[]"],
    ["a member that the class has not", NETWORK, '{"mtu": 9, "vlan": 3}'],
    ["a member of another type", NETWORK, '{"mtu": "9"}'],
    ["a member that is empty", NETWORK, '{"cidr": ""}'],
  ])("stays JSON with %s: the same input comes back", (_what, schema, text) => {
    const input = typedJson(text);

    expect(withJson(fieldOf(schema), input, false)).toBe(input);
  });

  it("changes nothing where it is so already, nor for a schema that takes JSON", () => {
    const input = typed("[1]");

    expect(withJson(fieldOf(STRING), input, false)).toBe(input);
    expect(withJson(fieldOf({ type: "array" }), input, true)).toBe(input);
  });
});

describe("the path of a variable", () => {
  it("is that of the project", () => {
    expect(variablePathOf("region")).toBe("spec.topology.variables[region]");
    expect(variablePathOf("network", "cidr")).toBe("spec.topology.variables[network].value.cidr");
  });
});

describe("what the answer of a dry run adds (P8, F11)", () => {
  const answerOf = (values: Record<string, unknown>) => ({
    topology: { variables: Object.entries(values).map(([name, value]) => ({ name, value })) },
  });

  it("is each variable that was not sent, in the text that YAML would show", () => {
    expect(
      addedValuesOf(
        { variables: [{ name: "region", value: "us-east" }] },
        answerOf({ region: "us-east", tier: "standard", tag: "", port: "1500", max: 110, debug: false, net: { a: 1 } }),
      ),
    ).toEqual([
      { label: "tier", text: "standard" },
      { label: "tag", text: '""' },
      { label: "port", text: '"1500"' },
      { label: "max", text: "110" },
      { label: "debug", text: "false" },
      { label: "net", text: '{"a":1}' },
    ]);
    expect(addedValuesOf({}, answerOf({ max: 110 }))).toEqual([{ label: "max", text: "110" }]);
  });

  it("is each member that was not sent, at any depth", () => {
    expect(
      addedValuesOf(
        {
          variables: [
            { name: "network", value: { cidr: "a", inner: {} } },
            { name: "disks", value: [{ size: 1 }, { size: 2, kind: "b" }] },
            { name: "empty", value: null },
          ],
        },
        answerOf({
          network: { cidr: "a", mtu: 1500, inner: { deep: true } },
          disks: [
            { size: 1, kind: "a" },
            { size: 2, kind: "b" },
          ],
          empty: null,
        }),
      ),
    ).toEqual([
      { label: "network.mtu", text: "1500" },
      { label: "network.inner.deep", text: "true" },
      { label: "disks[0].kind", text: "a" },
    ]);
  });

  it("is nothing for an answer that adds nothing, or that is none", () => {
    const sent = { variables: [{ name: "region", value: "us-east" }] };

    expect(addedValuesOf(sent, answerOf({ region: "us-east" }))).toEqual([]);
    expect(addedValuesOf(sent, undefined)).toEqual([]);
    expect(addedValuesOf(sent, { topology: { variables: "none" } })).toEqual([]);
  });

  it("tells that the variables were not checked when a default at the top of one is not in it (P10)", () => {
    const clusterClass = classWith([
      { name: "tier", required: true, schema: { type: "string", default: "standard" } },
      { name: "region", required: true, schema: STRING },
    ]);
    const region = { name: "region", value: "us-east" };

    expect(areVariablesChecked(clusterClass, { variables: [region] }, answerOf({ region: "us-east" }))).toBe(false);
    expect(areVariablesChecked(clusterClass, {}, undefined)).toBe(false);
    expect(
      areVariablesChecked(clusterClass, { variables: [region] }, answerOf({ region: "us-east", tier: "standard" })),
    ).toBe(true);
  });

  it("cannot tell with no such default left out, nor by the default of a member alone", () => {
    const tier = { name: "tier", schema: { type: "string", default: "standard" } };
    const sent = { variables: [{ name: "tier", value: "gold" }] };

    expect(areVariablesChecked(classWith([tier]), sent, answerOf({ tier: "gold" }))).toBe(true);
    expect(areVariablesChecked(classWith([tier]), sent, undefined)).toBe(true);
    expect(areVariablesChecked(classWith([{ name: "network", schema: NETWORK }]), {}, {})).toBe(true);
  });
});

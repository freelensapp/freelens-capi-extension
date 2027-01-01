/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The one module that reads the schemas of the variables of a ClusterClass (SPEC-0024, P5, P6, P13, "The variables",
// "Safety"): the field of each variable, the check of what was typed, the part of the body that sets them, the paths of
// their fields, what the answer of a dry run adds to them, and whether it looked at them (P10). It reads a ClusterClass
// and what the form or an answer holds, never a Cluster of a store; a schema is read from `unknown`, and no model
// gains a field. `variable-names.ts` is the only other module that names the variables, for the details.

import { fieldsOf, isFields, listOf, textOf } from "./objects";
import { CREATION_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { Fields } from "./objects";

/** The entries that a Cluster sets, ready to spread in its topology: no member when there is none (F1). */
export interface TopologyVariables {
  readonly variables?: readonly { readonly name: string; readonly value: unknown }[];
}

/** What was typed in a field, with the form of that field: another class can have another one for the name (P4). */
export interface TypedText {
  readonly form: ValueField["form"];
  /** A text, a number or JSON as typed; of a choice the JSON of its entry; "" is not set. */
  readonly text: string;
}

/** What was typed for one variable: its field of now reads it by `inputFor`. */
export interface VariableInput extends TypedText {
  /** The user asked for the field that takes JSON. */
  readonly asJson: boolean;
  /** Of an object drawn as fields: its box, and its members by their names. */
  readonly isSet: boolean;
  readonly members: ReadonlyMap<string, TypedText>;
}

/** By the name of the variable. One with no entry is not set. */
export type VariableInputs = ReadonlyMap<string, VariableInput>;

export const NOT_SET: VariableInput = { asJson: false, form: "text", text: "", isSet: false, members: new Map() };

/** What one field draws: that of a variable, or that of a member of an object. */
export interface ValueField {
  readonly form: "text" | "number" | "choice" | "json";
  /** The entries of an enum, and `true` and `false`, by their JSON; "Not set" is not among them. */
  readonly choices: readonly { readonly label: string; readonly json: string }[];
  /** Why the field takes JSON: "A list: write it as JSON." */
  readonly why?: string;
  readonly description?: string;
  /** The example, as a text. */
  readonly example?: string;
  /** The limits, as words: "From 10 to 250". */
  readonly limits: readonly string[];
  /** What the class does when it is not set: "Left empty: 1500", whole. */
  readonly notSet: string;
  /** Required, with no default: the form refuses it when it is not set. */
  readonly needed: boolean;
  /** The words of the form for a text typed there that it refuses, undefined for one that it takes (P7). */
  readonly refuses?: (text: string) => string | undefined;
}

/** One variable of the class. No variable is left out (P5). */
export interface VariableField {
  readonly name: string;
  /** The patch that defines it, for one of the status alone. */
  readonly from?: string;
  /** Required, with no default: its field stands open. */
  readonly needed: boolean;
  /** Its own field; undefined for an object that is drawn as fields. */
  readonly value?: ValueField;
  /** The members of an object that is drawn as fields. */
  readonly members?: readonly (ValueField & { readonly name: string })[];
  /** Its field as JSON, for "as JSON" and for a schema that no field can draw. */
  readonly json: ValueField;
}

/** What the form refuses in a variable, or in a member of it. */
export interface VariableProblem {
  readonly variable: string;
  readonly member?: string;
  readonly words: string;
  /** Nothing was typed: the name is in "Still to fill in". */
  readonly isMissing: boolean;
}

/** A value that the cluster adds, by the name of the variable, with that of the member: `network.mtu`. */
export interface AddedValue {
  readonly label: string;
  readonly text: string;
}

// What the class says of one variable: the first definition of its entry in the status, with which every other agrees
// when there is no conflict (F10), else its entry in the spec, so that a class that is not ready still shows its fields.
interface Definition {
  readonly name: string;
  readonly from?: string;
  readonly isRequired: boolean;
  readonly schema: Fields;
}

// The entries of a list by their names, each name once, in their order.
function entriesOf(list: unknown): ReadonlyMap<string, Fields> {
  const entries = new Map<string, Fields>();

  for (const each of listOf(list)) {
    const entry = fieldsOf(each);
    const name = writtenOf(entry?.name);

    if (entry !== undefined && name !== undefined && !entries.has(name)) entries.set(name, entry);
  }
  return entries;
}

function definitionsOf(clusterClass: KubeObjectData): readonly Definition[] {
  const ofSpec = entriesOf(fieldsOf(clusterClass.spec)?.variables);
  const ofStatus = entriesOf(fieldsOf(clusterClass.status)?.variables);

  return [...new Set([...ofSpec.keys(), ...ofStatus.keys()])].map((name) => {
    const defined = ofSpec.get(name);
    const first = fieldsOf(listOf(ofStatus.get(name)?.definitions).at(0)) ?? defined;
    const from = writtenOf(first?.from);

    return {
      name,
      ...(defined === undefined && from !== undefined && from !== INLINE ? { from } : {}),
      isRequired: first?.required === true,
      schema: fieldsOf(fieldsOf(first?.schema)?.openAPIV3Schema) ?? {},
    };
  });
}

// What the status writes for a definition that is that of the spec, and not of a patch.
const INLINE = "inline";

// A text with something in it.
function writtenOf(value: unknown): string | undefined {
  const text = textOf(value);

  return text === undefined || text.trim() === "" ? undefined : text;
}

// The closed list of "The variables": a schema with any other keyword, one of a later release too, takes JSON, since a
// field would ignore it. An `enum` is drawn for a text, a number or a boolean alone.
const VALUE_KEYWORDS: readonly string[] = [
  ...["type", "description", "example", "default", "enum", "minLength", "maxLength", "minimum", "maximum"],
  ...["exclusiveMinimum", "exclusiveMaximum", "pattern", "format", "x-kubernetes-validations", "x-metadata"],
];
const OBJECT_KEYWORDS: readonly string[] = [
  ...VALUE_KEYWORDS.filter((keyword) => keyword !== "enum"),
  ...["properties", "required"],
];
const COMBINATIONS: readonly string[] = ["allOf", "oneOf", "anyOf", "not"];
const VALUE_TYPES: readonly string[] = ["string", "integer", "number", "boolean"];

// The keywords that a schema has, those that are null left out.
function keywordsOf(schema: Fields): readonly string[] {
  return Object.entries(schema).flatMap(([keyword, value]) => ((value ?? undefined) === undefined ? [] : [keyword]));
}

// Why no field draws a value of a schema, or undefined; that of a member of an object when `isMember`, where an object
// is one inside another.
function undrawnOf(schema: Fields, isMember: boolean): string | undefined {
  const keywords = keywordsOf(schema);
  const type = textOf(schema.type);
  const isObject = type === "object";
  const known = isObject ? OBJECT_KEYWORDS : VALUE_KEYWORDS;
  const other = keywords.find((keyword) => !known.includes(keyword));

  if (keywords.some((keyword) => COMBINATIONS.includes(keyword))) return "A combination of schemas";
  if (type === "array") return "A list";
  if (isObject && !keywords.includes("properties") && keywords.includes("additionalProperties")) return "A map";
  if (isObject && isMember) return "An object";
  if (other !== undefined) return `It uses ${other}`;
  if (isObject) return membersIn(schema).length === 0 ? "An object with no members of its own" : undefined;
  if (type === undefined) return "No type";
  return VALUE_TYPES.includes(type) ? undefined : "A type that is not known here";
}

function membersIn(schema: Fields): readonly (readonly [string, Fields])[] {
  return Object.entries(fieldsOf(schema.properties) ?? {}).map(([name, member]) => [name, fieldsOf(member) ?? {}]);
}

// Why the whole of a variable takes JSON: its own reason, or that of the first of its members that no field draws.
function whyJsonOf(schema: Fields): string | undefined {
  const own = undrawnOf(schema, false);
  const [reason] =
    own !== undefined
      ? [own]
      : membersIn(schema).flatMap(([name, member]) => {
          const why = undrawnOf(member, true);

          return why === undefined ? [] : [[why, "in its member", name].join(" ")];
        });

  return reason === undefined ? undefined : `${reason}: write it as JSON.`;
}

// A limit that the form checks: of a number its value, of a text the characters that it has (F12).
interface Limit {
  readonly words: string;
  readonly holds: (size: number) => boolean;
}

function numberOf(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function rangeOf(
  least: number | undefined,
  most: number | undefined,
  { isAbove = false, isBelow = false, unitOf = (_count: number) => "" },
): readonly Limit[] {
  if (least !== undefined && most !== undefined && !isAbove && !isBelow) {
    return [{ words: `From ${least} to ${most}${unitOf(most)}`, holds: (size) => size >= least && size <= most }];
  }

  const limits: Limit[] = [];

  if (least !== undefined) {
    limits.push({
      words: `${isAbove ? "More than" : "At least"} ${least}${unitOf(least)}`,
      holds: (size) => (isAbove ? size > least : size >= least),
    });
  }
  if (most !== undefined) {
    limits.push({
      words: `${isBelow ? "Less than" : "At most"} ${most}${unitOf(most)}`,
      holds: (size) => (isBelow ? size < most : size <= most),
    });
  }
  return limits;
}

// The limits of a schema that mean something for its type, as the project checks them; one of a wrong type is left out.
function limitsOf(schema: Fields): readonly Limit[] {
  if (schema.type === "string") {
    const least = numberOf(schema.minLength);

    return rangeOf(least === 0 ? undefined : least, numberOf(schema.maxLength), {
      unitOf: (count) => (count === 1 ? " character" : " characters"),
    });
  }
  if (schema.type !== "integer" && schema.type !== "number") return [];
  return rangeOf(numberOf(schema.minimum), numberOf(schema.maximum), {
    isAbove: schema.exclusiveMinimum === true,
    isBelow: schema.exclusiveMaximum === true,
  });
}

function saidAs(word: string, text: string | undefined): readonly string[] {
  return text === undefined ? [] : [[word, text].join(" ")];
}

// The limits that the form says and leaves to the cluster, whose dialect is not that of JavaScript (P7, F12).
function saidLimitsOf(schema: Fields): readonly string[] {
  const pattern = writtenOf(schema.pattern);
  const format = writtenOf(schema.format);
  const rules = listOf(schema["x-kubernetes-validations"]).flatMap((each) => {
    const rule = fieldsOf(each);

    return writtenOf(rule?.message) ?? writtenOf(rule?.rule) ?? [];
  });

  return [...saidAs("Matches", pattern), ...saidAs("Format", format), ...rules];
}

// A value as a text that reads as nothing else: a text as it is, but one that is empty or that JSON takes for another
// value, as "1" and "true", between its quotes; anything else as JSON.
function plainOf(value: unknown): string {
  const text = textOf(value);

  return text === undefined || text === "" || parsedOf(text) !== undefined ? jsonOf(value) : text;
}

function jsonOf(value: unknown): string {
  return JSON.stringify(value) ?? "";
}

// The value of a text of JSON, in a list of its own since it can be null; undefined for a text that is no JSON. A -0 in
// it is a 0, at any depth: JSON writes it so, and the YAML of the pane would not.
function parsedOf(text: string): readonly [unknown] | undefined {
  try {
    return [JSON.parse(text, (_key, value: unknown) => (value === 0 ? 0 : value))];
  } catch {
    return undefined;
  }
}

function choicesOf(schema: Fields): ValueField["choices"] {
  const entries = listOf(schema.enum);
  const values = entries.length === 0 && schema.type === "boolean" ? [true, false] : entries;

  return [...new Map(values.map((value) => [jsonOf(value), plainOf(value)]))].map(([json, label]) => ({ label, json }));
}

// What the class does when a value is not set (P6, F11): its default, whatever it is, or nothing.
function notSetOf(preset: unknown): string {
  if (preset === undefined) return CREATION_WORDS.leftEmpty(CREATION_WORDS.notSetValue);
  if (preset === "") return CREATION_WORDS.leftEmpty(CREATION_WORDS.emptyText);
  return CREATION_WORDS.leftEmpty(textOf(preset) ?? jsonOf(preset));
}

// The field of a value as its type draws it, and the one that takes JSON, whose example is JSON too.
function drawnFieldOf(schema: Fields, isRequired: boolean): ValueField {
  const limits = limitsOf(schema);
  const choices = choicesOf(schema);
  const example = schema.example ?? undefined;
  const common = {
    choices,
    description: writtenOf(schema.description),
    example: example === undefined ? undefined : (textOf(example) ?? jsonOf(example)),
    limits: [...limits.map(({ words }) => words), ...saidLimitsOf(schema)],
    notSet: notSetOf(schema.default ?? undefined),
    needed: isRequired && (schema.default ?? undefined) === undefined,
  };

  if (choices.length > 0) return { ...common, form: "choice", refuses: (text) => choiceProblemOf(choices, text) };
  if (schema.type === "string") return { ...common, form: "text", refuses: (text) => sizeProblemOf(limits, text) };
  return {
    ...common,
    form: "number",
    refuses: (text) => numberProblemOf(limits, text, schema.type === "integer"),
  };
}

function jsonFieldOf(schema: Fields, isRequired: boolean, why: string | undefined): ValueField {
  const example = schema.example ?? undefined;

  return {
    ...drawnFieldOf(schema, isRequired),
    form: "json",
    choices: [],
    ...(why === undefined ? {} : { why }),
    example: example === undefined ? undefined : jsonOf(example),
    refuses: jsonProblemOf,
  };
}

// The digits of a number as JSON writes them, the one way in which the body can hold it.
const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e(?:\+|-)?\d+)?$/i;

// Whether a number is written in the body as it was typed: a whole one past 9007199254740991 is rounded (F12), and one
// past every number of the language would be written as null.
function isExact(value: unknown): boolean {
  return typeof value !== "number" || (Number.isFinite(value) && !(Number.isInteger(value) && !isSafe(value)));
}

function isSafe(value: number): boolean {
  return Number.isSafeInteger(value);
}

// Whether every number of a text of JSON is, at any depth. The text parses, as its caller knows.
function isExactJson(text: string): boolean {
  let isAllExact = true;

  JSON.parse(text, (_key, value: unknown) => {
    if (!isExact(value)) isAllExact = false;
    return value;
  });
  return isAllExact;
}

function choiceProblemOf(choices: ValueField["choices"], text: string): string | undefined {
  // What was chosen for a class that had another choice of this name (P4).
  if (!choices.some(({ json }) => json === text)) return "Choose one of its values.";
  return isExactJson(text) ? undefined : CREATION_WORDS.tooLarge;
}

function jsonProblemOf(text: string): string | undefined {
  if (parsedOf(text) === undefined) return CREATION_WORDS.notJson;
  return isExactJson(text) ? undefined : CREATION_WORDS.tooLarge;
}

function brokenOf(limits: readonly Limit[], size: number): string | undefined {
  const broken = limits.find((limit) => !limit.holds(size));

  return broken === undefined ? undefined : `${broken.words}.`;
}

function numberProblemOf(limits: readonly Limit[], text: string, isWhole: boolean): string | undefined {
  const digits = text.trim();
  const value = Number(digits);

  if (!NUMBER.test(digits) || (isWhole && Number.isFinite(value) && !Number.isInteger(value))) {
    // The limits alone do not say why 12.5 is refused between 10 and 250.
    return [isWhole ? "Write a whole number" : "Write a number", ...limits.map(({ words }) => words)]
      .map((words) => `${words}.`)
      .join(" ");
  }
  return isExact(value) ? brokenOf(limits, value) : CREATION_WORDS.tooLarge;
}

// A length counts the characters, one beyond 16 bits once (F12).
function sizeProblemOf(limits: readonly Limit[], text: string): string | undefined {
  return brokenOf(limits, [...text].length);
}

/** The fields of the variables of a class: those of its spec in its order, then those of its status alone (F10). */
export function variableFieldsOf(clusterClass: KubeObjectData): readonly VariableField[] {
  return definitionsOf(clusterClass).map(({ name, from, isRequired, schema }) => {
    const why = whyJsonOf(schema);
    const json = jsonFieldOf(schema, isRequired, why);
    const common = { name, ...(from === undefined ? {} : { from }), needed: json.needed, json };

    if (why !== undefined) return { ...common, value: json };
    if (schema.type !== "object") return { ...common, value: drawnFieldOf(schema, isRequired) };
    return {
      ...common,
      members: membersIn(schema).map(([member, own]) => ({
        ...drawnFieldOf(own, listOf(schema.required).includes(member)),
        name: member,
      })),
    };
  });
}

// The one field in which a variable is typed now, undefined for an object that is drawn as the fields of its members.
function fieldTypedIn(field: VariableField, input: VariableInput): ValueField | undefined {
  return input.asJson ? field.json : field.value;
}

// A text of blanks is a text, and nothing anywhere else.
function isTyped({ form, text }: TypedText): boolean {
  return (form === "text" ? text : text.trim()) !== "";
}

/** Whether a variable is sent (P6). An object that the class requires has no box, and always is. */
export function isVariableSet(field: VariableField, input?: VariableInput): boolean {
  const read = inputFor(field, input);
  const own = fieldTypedIn(field, read);

  return own === undefined ? field.needed || read.isSet : isTyped(read);
}

// The value of a text that was typed. One that the form refuses is given as the text that it is: the object that shows
// beside the form holds what was written, and nothing sends it. A number is read without the blanks around it, of which
// JSON knows four alone.
function valueOf({ form, text }: TypedText): unknown {
  if (form === "text") return text;

  const written = form === "number" ? text.trim() : text;
  const problem = form === "number" ? numberProblemOf([], written, false) : jsonProblemOf(written);

  return problem === undefined ? parsedOf(written)?.at(0) : text;
}

// The members of an object that were typed, by their names.
function objectOf(members: Iterable<readonly [string, TypedText]>): Fields {
  return Object.fromEntries([...members].flatMap(([name, own]) => (isTyped(own) ? [[name, valueOf(own)]] : [])));
}

// The members of an input as the fields of a class read them, in the order of the class.
function membersFor(field: VariableField, input: VariableInput): readonly (readonly [string, TypedText])[] {
  return (field.members ?? []).map((member) => [
    member.name,
    { form: member.form, text: textFor(member, input.members.get(member.name)) },
  ]);
}

// What was typed as it is written in a field for a value, undefined when that field cannot hold the value whole: an
// empty text is one that is not set there, and a field of one line has no line ends.
function textIn(field: ValueField, value: unknown): string | undefined {
  if (field.form === "text") {
    const text = textOf(value);

    return text === undefined || text === "" || /[\n\r]/.test(text) ? undefined : text;
  }
  if (field.form === "number") return typeof value === "number" ? jsonOf(value) : undefined;
  return field.choices.find(({ json }) => json === jsonOf(value))?.json;
}

// What was typed as a field of one line has it: a number and a boolean as they were written, so that no digit changes;
// undefined for a list, an object and null.
function plainTextOf({ form, text }: TypedText): string | undefined {
  if (form === "text") return text;
  if (form === "number") return text.trim();

  const value = parsedOf(text)?.at(0);

  return typeof value === "number" || typeof value === "boolean" ? text.trim() : textOf(value);
}

/**
 * What was typed for a variable, or for a member of it, as its field of now writes it (P4): the text itself in a field
 * of the form that it was typed in, its value in any other, and "" where that has no place, which is not set. It is
 * converted here, where it is read, and never where a class is chosen, since a class can change under the open form:
 * the input stays as it was typed, for the class that it was typed for.
 */
export function textFor(field: ValueField, typed: TypedText = NOT_SET): string {
  if (typed.form === field.form) return typed.text;
  // What is no JSON stands for no value.
  if (!isTyped(typed) || (typed.form === "json" && parsedOf(typed.text) === undefined)) return "";
  if (field.form === "json") return jsonTextOf(typed);

  const text = plainTextOf(typed);

  if (field.form === "number") return text !== undefined && NUMBER.test(text.trim()) ? text.trim() : "";
  if (field.form === "text") return textIn(field, text) ?? "";
  // The entry of the value, else that of its text, else the one that is written so: the number 3 for the text 3.
  return (
    textIn(field, valueOf(typed)) ?? textIn(field, text) ?? field.choices.find(({ json }) => json === text)?.json ?? ""
  );
}

/**
 * An input as the field of its variable has it now: everything that reads an input reads it through here. Its text is
 * that of `textFor`, and an object goes from the fields of its members to JSON, or back; the text of a member is still
 * to read by `textFor`. One that the user turned into JSON stays so, since every variable has a field for it.
 */
export function inputFor(field: VariableField, input: VariableInput = NOT_SET): VariableInput {
  if (input.asJson) return input;
  if (field.value !== undefined) {
    if (!input.isSet && input.form === field.value.form) return input;

    const typed: TypedText = input.isSet ? { form: "json", text: jsonOfObject(input.members) } : input;

    return { ...NOT_SET, form: field.value.form, text: textFor(field.value, typed) };
  }
  if (input.isSet || !isTyped(input)) return input;

  const value = valueOf(input);

  if (!isFields(value)) return NOT_SET;
  return {
    ...NOT_SET,
    isSet: true,
    members: new Map(Object.entries(value).map(([name, own]) => [name, { form: "json", text: jsonOf(own) }])),
  };
}

/** An input that `inputFor` read, with a text that was typed in its own field, or in that of a member. */
export function withText(input: VariableInput, { form }: ValueField, text: string, member?: string): VariableInput {
  if (member === undefined) return { ...input, form, text };
  // An object that the class requires has no box to set it.
  return { ...input, isSet: true, members: new Map([...input.members, [member, { form, text }]]) };
}

/**
 * A text of several lines that is pasted in a field of one line, or dropped on it, with the line ends that a field of
 * more lines would have, and none after the last line. Undefined for a text of one line, which the browser puts there.
 */
export function severalLinesOf(given: string): string | undefined {
  const text = given.replace(/\r\n?/g, "\n").replace(/\n+$/, "");

  return text.includes("\n") ? text : undefined;
}

/**
 * Turns the field of a variable into the one that takes JSON, or back, with its value ("as JSON"). The same input comes
 * back when the fields cannot hold the value: it stays JSON. What was typed for another class and has no place in the
 * fields of this one has it in JSON, where nothing of it is lost.
 */
export function withJson(field: VariableField, input: VariableInput, asJson: boolean): VariableInput {
  if (input.asJson === asJson || field.value?.form === "json") return input;
  if (asJson) return { ...NOT_SET, asJson, form: "json", text: wholeJsonOf(field, input) };
  if (input.text.trim() === "") return NOT_SET;

  const parsed = jsonProblemOf(input.text) === undefined ? parsedOf(input.text) : undefined;

  if (parsed === undefined) return input;

  const value = parsed.at(0);

  if (field.value !== undefined) {
    const text = textIn(field.value, value);

    return text === undefined ? input : { ...NOT_SET, form: field.value.form, text };
  }
  if (!isFields(value)) return input;

  const typed = Object.entries(value).flatMap(([name, own]) => {
    const member = field.members?.find((each) => each.name === name);
    const text = member === undefined ? undefined : textIn(member, own);

    return member === undefined || text === undefined ? [] : [[name, { form: member.form, text }] as const];
  });

  return typed.length < Object.keys(value).length ? input : { ...NOT_SET, isSet: true, members: new Map(typed) };
}

// What was typed for a variable, as JSON: as its fields of now write it, and what has no place there as it was typed.
function wholeJsonOf(field: VariableField, input: VariableInput): string {
  const read = inputFor(field, input);

  if (field.value !== undefined && isTyped(read)) return jsonTextOf(read);
  // One that the class requires sends its members also where another class had a box for them, which was cleared.
  if (field.value === undefined && (read.isSet || (field.needed && [...read.members].length > 0))) {
    const drawn = membersFor(field, read).filter(([, own]) => isTyped(own));
    const names = new Set(drawn.map(([name]) => name));
    const others = [...read.members].filter(([name]) => !names.has(name));

    return jsonOfObject([...drawn, ...others]);
  }
  if (input.isSet) return jsonOfObject(input.members);
  if (isTyped(input)) return jsonTextOf(input);
  // An object that the class requires has no box, and is there with no member.
  return isVariableSet(field, read) ? jsonOfObject([]) : "";
}

// The digits of a number stay as they were typed, whatever they are, without the blanks around them.
function jsonTextOf({ form, text }: TypedText): string {
  if (form === "text") return jsonOf(text);
  return form === "number" ? text.trim() : text;
}

// The digits of a member stay too: a number that is too large is refused in JSON as it was in its field. What is no
// JSON is there as the text that it is.
function jsonOfObject(members: Iterable<readonly [string, TypedText]>): string {
  const lines = [...members]
    .filter(([, own]) => isTyped(own))
    .map(([name, own]) => {
      const text = jsonTextOf(own);

      return `  ${jsonOf(name)}: ${parsedOf(text) === undefined ? jsonOf(own.text) : text}`;
    });
  const whole = lines.length === 0 ? "{}" : `{\n${lines.join(",\n")}\n}`;

  return jsonProblemOf(whole) === undefined ? JSON.stringify(parsedOf(whole)?.at(0), undefined, 2) : whole;
}

/** What the form refuses, in the order of the fields (P7). An input of a variable that the class has not is left out. */
export function variableProblemsOf(
  fields: readonly VariableField[],
  inputs: VariableInputs,
): readonly VariableProblem[] {
  const problemOf = (own: ValueField, text: string, place: { variable: string; member?: string }) => {
    const isMissing = !isTyped({ form: own.form, text });
    const words = isMissing ? (own.needed ? CREATION_WORDS.classRequires : undefined) : own.refuses?.(text);

    return words === undefined ? [] : [{ ...place, words, isMissing }];
  };

  return fields.flatMap((field) => {
    const input = inputFor(field, inputs.get(field.name));
    const own = fieldTypedIn(field, input);

    if (own !== undefined) return problemOf(own, input.text, { variable: field.name });
    if (!isVariableSet(field, input)) return [];
    return (field.members ?? []).flatMap((member) =>
      problemOf(member, textFor(member, input.members.get(member.name)), { variable: field.name, member: member.name }),
    );
  });
}

/** The part of the body that sets the variables: those that are set, in the order of the class (P6). */
export function topologyVariablesOf(fields: readonly VariableField[], inputs: VariableInputs): TopologyVariables {
  const variables = fields.flatMap((field) => {
    const input = inputFor(field, inputs.get(field.name));
    const own = fieldTypedIn(field, input);

    if (!isVariableSet(field, input)) return [];
    return [{ name: field.name, value: own === undefined ? objectOf(membersFor(field, input)) : valueOf(input) }];
  });

  return variables.length === 0 ? {} : { variables };
}

const VARIABLES_PATH = "spec.topology.variables";

/** The path of a variable in the object, or of a member of its value ("Where a refusal goes"). */
export function variablePathOf(name: string, member?: string): string {
  const variable = `${VARIABLES_PATH}[${name}]`;

  return member === undefined ? variable : [variable, "value", member].join(".");
}

// The variables of the `spec` that came back, by their names.
function answeredIn(answer: unknown): ReadonlyMap<string, Fields> {
  return entriesOf(fieldsOf(fieldsOf(answer)?.topology)?.variables);
}

// The members that an answer has at any depth and the value that was sent has not.
function addedIn(label: string, sent: unknown, answered: unknown): readonly AddedValue[] {
  const compare = (name: string, isSent: boolean, one: unknown, other: unknown) =>
    isSent ? addedIn(name, one, other) : [{ label: name, text: plainOf(other) }];

  if (Array.isArray(sent)) {
    return listOf(answered).flatMap((item, index) =>
      compare(`${label}[${index}]`, index < sent.length, sent.at(index), item),
    );
  }
  if (!isFields(sent)) return [];

  const members = new Map(Object.entries(sent));

  return Object.entries(fieldsOf(answered) ?? {}).flatMap(([name, value]) =>
    compare([label, name].join("."), members.has(name), members.get(name), value),
  );
}

/** What the answer of a dry run, its `spec`, adds to the variables of the body that was sent (P8, F11). */
export function addedValuesOf(sent: TopologyVariables, answer: unknown): readonly AddedValue[] {
  const values = new Map((sent.variables ?? []).map(({ name, value }) => [name, value]));

  return [...answeredIn(answer)].flatMap(([name, { value }]) =>
    values.has(name) ? addedIn(name, values.get(name), value) : [{ label: name, text: plainOf(value) }],
  );
}

/**
 * Whether the cluster looked at the variables: the answer, its `spec`, lacks none that the body left out and has a
 * default at its top (P10). With no such variable nothing tells, and the header of the answer says the rest.
 */
export function areVariablesChecked(clusterClass: KubeObjectData, sent: TopologyVariables, answer: unknown): boolean {
  const names = new Set([...(sent.variables ?? []).map(({ name }) => name), ...answeredIn(answer).keys()]);

  return definitionsOf(clusterClass).every(
    ({ name, schema }) => (schema.default ?? undefined) === undefined || names.has(name),
  );
}

/** The definitions of the status of a class as one text, to tell whether they changed: a patch can change them alone (P4). */
export function definitionsTextOf(clusterClass: KubeObjectData | undefined): string {
  return JSON.stringify(fieldsOf(clusterClass?.status)?.variables) ?? "";
}

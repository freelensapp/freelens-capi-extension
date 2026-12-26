// The shape of an interface of a model, and what of an object of a fixture does not fit it (SPEC-0009, "Tests", "Unit",
// the models of the two kinds). A shape is checked against its interface by the type check: every key of the interface,
// each required as the interface makes it, and the kind of its value. A test reads the objects of the fixtures against
// the shape of its model: a field that the interface does not declare, a required one missing, or a value of another
// kind fails it. The tests of the models of a MachineDeployment and of a MachineSet share the helpers, with the shapes
// of the interfaces of `src/renderer/api/types.ts` that both kinds carry; those of a Cluster, of a Machine and of a
// MachinePool keep helpers of their own under the same names, whose text differs.

import type {
  Condition,
  LabelSelector,
  LabelSelectorRequirement,
  MachineNamingSpec,
  StatusVersion,
  V1Beta1Condition,
} from "../src/renderer/api/types";

export type Shape =
  | "string"
  | "number"
  | "boolean"
  | "number or percentage"
  // An object that another test reads whole.
  | "object"
  | { readonly list: Shape }
  | { readonly map: "string" }
  | { readonly union: readonly string[] }
  | { readonly fields: Readonly<Record<string, { readonly required: boolean; readonly value: Shape }>> };

type ShapeOf<T> = {
  readonly [K in keyof T]-?: { readonly required: {} extends Pick<T, K> ? false : true; readonly value: Shape };
};

export function fields<T>(shape: ShapeOf<T>): Shape {
  return { fields: shape as Readonly<Record<string, { readonly required: boolean; readonly value: Shape }>> };
}

export const listOf = (value: Shape): Shape => ({ list: value });

// The interfaces that both kinds carry: the label selector, the naming of the Machines, the versions of a status
// (api/core/v1beta2/common_types.go:271-282) and its conditions, with those that its deprecated block keeps.

export const LABEL_SELECTOR: Shape = fields<LabelSelector>({
  matchLabels: { required: false, value: { map: "string" } },
  matchExpressions: {
    required: false,
    value: listOf(
      fields<LabelSelectorRequirement>({
        key: { required: true, value: "string" },
        operator: { required: true, value: "string" },
        values: { required: false, value: listOf("string") },
      }),
    ),
  },
});

export const MACHINE_NAMING: Shape = fields<MachineNamingSpec>({ template: { required: false, value: "string" } });

// The order in which either kind deletes its Machines as it scales down.
export const DELETION_ORDER: Shape = { union: ["Random", "Newest", "Oldest"] };

export const VERSIONS: Shape = listOf(
  fields<StatusVersion>({
    version: { required: true, value: "string" },
    replicas: { required: false, value: "number" },
  }),
);

export const CONDITIONS: Shape = listOf(
  fields<Condition>({
    type: { required: true, value: "string" },
    status: { required: true, value: { union: ["True", "False", "Unknown"] } },
    observedGeneration: { required: false, value: "number" },
    lastTransitionTime: { required: true, value: "string" },
    reason: { required: true, value: "string" },
    message: { required: true, value: "string" },
  }),
);

export const V1BETA1_CONDITIONS: Shape = listOf(
  fields<V1Beta1Condition>({
    type: { required: true, value: "string" },
    status: { required: true, value: "string" },
    severity: { required: false, value: "string" },
    lastTransitionTime: { required: true, value: "string" },
    reason: { required: false, value: "string" },
    message: { required: false, value: "string" },
  }),
);

// What of a value does not fit a shape, by its path.
export function misfits(value: unknown, shape: Shape, path: string): string[] {
  if (shape === "string" || shape === "number" || shape === "boolean") {
    return typeof value === shape ? [] : [`${path}: ${typeof value}, not ${shape}`];
  }
  if (shape === "number or percentage") {
    return typeof value === "number" || (typeof value === "string" && /^\d+%$/.test(value))
      ? []
      : [`${path}: ${String(value)}, not a number or a percentage`];
  }
  if (typeof shape !== "string" && "union" in shape)
    return shape.union.includes(value as string) ? [] : [`${path}: ${String(value)} is not in the union`];
  if (typeof shape !== "string" && "list" in shape) {
    return Array.isArray(value)
      ? value.flatMap((item, index) => misfits(item, shape.list, `${path}[${index}]`))
      : [`${path}: not a list`];
  }

  if (typeof value !== "object" || value === null || Array.isArray(value)) return [`${path}: not an object`];
  if (shape === "object") return [];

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

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// A label selector of Kubernetes, for every kind that has one (SPEC-0005, P7; SPEC-0013, P7 and P11): which labels it
// selects, whether Kubernetes accepts it, and the text that the views write for it. Its `matchLabels` each ask a label
// of that value, and its `matchExpressions` each ask, by their operator, a label with one of their values (In), with
// none of them or no such label (NotIn), the label (Exists), or no such label (DoesNotExist).
//
// Kubernetes takes an empty selector as everything and a null one as nothing. What a controller of Cluster API does with
// an empty or an absent field is its own, so the caller says it: everything, as for a health check and a drain rule,
// which read an absent selector as an empty one, or nothing, as for the controller of a ClusterResourceSet
// (core/reconcilers/clusterresourceset/clusterresourceset_controller.go:260-288).
//
// A selector that Kubernetes refuses to convert is not valid and selects nothing: one that is not a mapping, an operator
// that it does not know, In or NotIn with no values, Exists or DoesNotExist with some, a field that is not of its type,
// a key that is not the key of a label, or a value that is not the value of a label, as the syntax of the labels of
// Kubernetes gives them. The schema of a kind lets some of these through, and a webhook may refuse them, so a cluster
// without that webhook may hold one.

import { fieldsOf, isFields, listOf, textOf } from "./objects";

import type { Fields } from "./objects";

// One thing that a selector asks: whether some labels hold it, and its text.
interface Requirement {
  readonly isMet: (labels: Fields) => boolean;
  readonly text: string;
}

// A name of a label key, and a value of a label: 63 characters at most, letters and digits at its two ends, letters,
// digits, `-`, `_` and `.` between them; a value may also be empty. The prefix of a key, before its one `/`, is a DNS
// subdomain of 253 characters at most: lowercase letters, digits, `-` and `.`, each of its parts with a letter or a
// digit at its two ends.
const NAME = /^([A-Za-z0-9][-A-Za-z0-9_.]*)?[A-Za-z0-9]$/;
const SUBDOMAIN = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/;

function isName(text: string): boolean {
  return text.length <= 63 && NAME.test(text);
}

/** Whether a text is a DNS subdomain, as the name of an object is; its length is for the caller, since each field has its own. */
export function isSubdomain(text: string): boolean {
  return SUBDOMAIN.test(text);
}

/** Whether a text is the key of a label. */
export function isLabelKey(key: string): boolean {
  const parts = key.split("/");

  if (parts.length > 2) return false;
  if (parts.length === 2 && (parts[0].length > 253 || !isSubdomain(parts[0]))) return false;
  return isName(parts[parts.length - 1]);
}

/** Whether a text is the value of a label. */
export function isLabelValue(value: string): boolean {
  return value === "" || isName(value);
}

function has(labels: Fields, key: string): boolean {
  return Object.hasOwn(labels, key) && typeof labels[key] === "string";
}

// A requirement of `matchExpressions`, or undefined for one that Kubernetes refuses.
function requirementOf(value: unknown): Requirement | undefined {
  const fields = fieldsOf(value);
  const key = textOf(fields?.key);
  const operator = textOf(fields?.operator);
  const written = fields?.values;
  const values = listOf(written);

  if (key === undefined || operator === undefined || !isLabelKey(key)) return undefined;
  if (written !== undefined && !Array.isArray(written)) return undefined;
  if (values.some((entry) => typeof entry !== "string" || !isLabelValue(entry))) return undefined;

  const isHeld = (labels: Fields) => has(labels, key) && values.includes(labels[key]);

  switch (operator) {
    case "In":
      return values.length === 0 ? undefined : { isMet: isHeld, text: `${key} in (${values.join(", ")})` };
    case "NotIn":
      return values.length === 0
        ? undefined
        : { isMet: (labels) => !isHeld(labels), text: `${key} notin (${values.join(", ")})` };
    case "Exists":
      return values.length > 0 ? undefined : { isMet: (labels) => has(labels, key), text: key };
    case "DoesNotExist":
      return values.length > 0 ? undefined : { isMet: (labels) => !has(labels, key), text: `!${key}` };
    default:
      return undefined;
  }
}

// The requirements of a selector: one for each label of `matchLabels`, then one for each expression, none for an absent
// or an empty one; undefined when Kubernetes refuses the selector.
function requirementsOf(selector: unknown): Requirement[] | undefined {
  if (selector === undefined || selector === null) return [];

  const fields = fieldsOf(selector);

  if (fields === undefined) return undefined;

  const matchLabels = fields.matchLabels;
  const matchExpressions = fields.matchExpressions;

  if (matchLabels !== undefined && !isFields(matchLabels)) return undefined;
  if (matchExpressions !== undefined && !Array.isArray(matchExpressions)) return undefined;

  const labels = Object.entries(fieldsOf(matchLabels) ?? {});

  if (labels.some(([key, value]) => typeof value !== "string" || !isLabelKey(key) || !isLabelValue(value)))
    return undefined;

  const expressions = listOf(matchExpressions).map(requirementOf);

  if (expressions.includes(undefined)) return undefined;
  return [
    ...labels.map(
      ([key, value]): Requirement => ({
        isMet: (written) => has(written, key) && written[key] === value,
        text: `${key}=${value}`,
      }),
    ),
    ...(expressions as Requirement[]),
  ];
}

// What an absent or an empty selector selects, which each controller decides for its own (SPEC-0013, P11).
export type EmptySelection = "none" | "all";

// Whether a selector selects an object with these labels; one that is not valid selects nothing.
export function selectorSelects(selector: unknown, labels: unknown, whenEmpty: EmptySelection = "none"): boolean {
  const requirements = requirementsOf(selector);
  const written = fieldsOf(labels) ?? {};

  if (requirements === undefined) return false;
  if (requirements.length === 0) return whenEmpty === "all";
  return requirements.every((requirement) => requirement.isMet(written));
}

// Whether Kubernetes would accept a selector (SPEC-0013, P11), an absent and an empty one included.
export function selectorIsValid(selector: unknown): boolean {
  return requirementsOf(selector) !== undefined;
}

// The form in which every view writes a selector (SPEC-0013, P7): `key=value`, `key in (a, b)`, `key notin (a)`, `key`
// and `!key`, joined by commas; the words `empty` for an absent or an empty one, which a kind whose empty selector
// selects nothing gives; and undefined for one that is not valid.
export function selectorText(selector: unknown, empty = "all"): string | undefined {
  const requirements = requirementsOf(selector);

  return requirements?.length === 0 ? empty : requirements?.map((requirement) => requirement.text).join(", ");
}

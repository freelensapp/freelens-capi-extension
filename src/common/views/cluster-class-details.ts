/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the views read of a ClusterClass beside its status, as plain data (SPEC-0012, "The model of a ClusterClass",
// "The details of a ClusterClass"): the template that a part of a class names. The sections of the details come with
// the third pull request of the spec.

import { fieldsOf, textOf } from "./objects";

// The template of a part of a class: a reference, which names its version (fact 2), or the inline template that
// v1.15 puts beside it, with its kind and its version alone (fact 16). Nothing else of an inline template is read,
// whose content can be that of a KubeadmConfigTemplate (SPEC-0001, A3).
export type ClassTemplate =
  | { readonly form: "reference"; readonly kind: string; readonly name: string; readonly apiVersion: string }
  | { readonly form: "inline"; readonly kind: string; readonly apiVersion: string | undefined };

function written(value: unknown): string | undefined {
  const text = textOf(value);

  return text === "" ? undefined : text;
}

// The template of a part of a class, its infrastructure, its control plane, the Machines of its control plane, or the
// bootstrap or the infrastructure of a class of workers; undefined for a part that names none. The reference comes
// first, whose three fields the schema of the release requires.
export function classTemplateOf(part: unknown): ClassTemplate | undefined {
  const fields = fieldsOf(part);
  const reference = fieldsOf(fields?.templateRef);
  const [kind, name, apiVersion] = [written(reference?.kind), written(reference?.name), written(reference?.apiVersion)];

  if (kind !== undefined && name !== undefined && apiVersion !== undefined) {
    return { form: "reference", kind, name, apiVersion };
  }

  const inline = fieldsOf(fields?.template);
  const inlineKind = written(inline?.kind);

  return inlineKind === undefined
    ? undefined
    : { form: "inline", kind: inlineKind, apiVersion: written(inline?.apiVersion) };
}

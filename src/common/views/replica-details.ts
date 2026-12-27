/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the details of a MachineDeployment and of a MachineSet share (SPEC-0009, "The details", P7), as pure functions:
// the selector, the counters, the Machines counted by their health, the template with its two references, the bound of
// the remediations, and what a name in a message opens. `replica-list.tsx` holds what their two lists share, and
// `replica-sections.ts` the rows that they share with the other kinds with replicas (SPEC-0010, P2).

import { subjectKindsOf } from "./cluster-details";
import { machineRowOf } from "./context";
import { machineCountsOf } from "./machine-counts";
import { fieldsOf, nameOf, namespaceOf, textOf } from "./objects";
import { referenceView } from "./reference-sections";
import { clusterCell, countersOf } from "./replica-cells";
import { counterRows, templateFieldsOf } from "./replica-sections";
import { addressOf } from "./tree-address";
import { MACHINE_DEPLOYMENT_DETAIL_WORDS } from "./words";

import type { KubeObjectData, MachineObject } from "../status/index";
import type { SubjectTarget } from "./cluster-details";
import type { ContextIndex, InputState, MachineClusterInput, ProviderKindObjects, StatusMemo } from "./context";
import type { MachineCounts } from "./machine-counts";
import type { ObjectReference, ReferenceResult, ReferenceSubject } from "./reference-sections";
import type { ReplicaCounter, ReplicasSetBy } from "./replica-cells";
import type { CounterRow, TemplateFields } from "./replica-sections";

const CORE = "cluster.x-k8s.io";

// What the details of an object of the two kinds take beside its row.
export interface ReplicaDetailsInput {
  // The index of the context of the view: of the page, of the read of one object, or of the tree.
  readonly index: ContextIndex;
  readonly now: number;
  readonly memo: StatusMemo;
  // The kinds of a provider that the view read, by `group/kind`, among them those that the templates name.
  readonly kinds: ReadonlyMap<string, ProviderKindObjects> | undefined;
  // In the tree, what it computed for each of its nodes, by the identity of the node.
  readonly statusOf?: (node: string) => ReferenceResult | undefined;
}

// Replicas ("The details", 4; P8)
export interface ReplicaReplicas {
  readonly counters: readonly CounterRow[];
  readonly setBy: ReplicasSetBy;
}

// Template ("The details", 7; P11, P12)
export interface ReplicaTemplate {
  readonly fields: TemplateFields;
  // `spec.machineNaming.template` and `spec.deletion.order`, as written; undefined while unset.
  readonly machineNames: string | undefined;
  readonly deletionOrder: string | undefined;
  readonly bootstrap: ObjectReference | undefined;
  // The name of the data Secret, with no reference in its place: text, never read.
  readonly dataSecretName: string | undefined;
  readonly infrastructure: ObjectReference | undefined;
}

// A text as written, undefined while unset or empty.
export function written(value: unknown): string | undefined {
  return textOf(value) || undefined;
}

// A number or a percentage as written, the two forms of a limit of a rollout and of the remediations.
export function amountOf(value: unknown): string | undefined {
  return typeof value === "number" ? String(value) : written(value);
}

// `status.selector` as written; undefined while unset (fact 2).
export function selectorOf(object: KubeObjectData): string | undefined {
  return written(fieldsOf(object.status)?.selector);
}

// The rows of the counters, in Machines, each with what the project counts in it.
export function countersIn(
  object: KubeObjectData,
  counts: Readonly<Record<ReplicaCounter["label"], string>>,
): readonly CounterRow[] {
  return counterRows(
    countersOf(object, "Machines").map(({ label, count }) => ({ label, count, tooltip: [counts[label]] })),
    "Machines",
  );
}

// Some Machines of the namespace of an object, or how they are not given, counted by their health (P10): by the result
// of its node in the tree, else by that of its row on the page of the Machines.
export function machinesCounted(
  { index, now, memo, statusOf }: ReplicaDetailsInput,
  namespace: string,
  machines: readonly MachineObject[] | InputState,
): MachineCounts {
  return machineCountsOf(
    index,
    namespace,
    machines,
    (machine) =>
      statusOf?.(addressOf(CORE, "Machine", nameOf(machine) ?? "")) ?? machineRowOf(index, machine, now, memo),
  );
}

// The rows of the template of an object, with its two references.
export function templateOf(
  { index, kinds }: ReplicaDetailsInput,
  object: KubeObjectData,
  cluster: MachineClusterInput,
): ReplicaTemplate {
  const spec = fieldsOf(object.spec);
  const template = fieldsOf(fieldsOf(spec?.template)?.spec);
  const bootstrap = fieldsOf(template?.bootstrap);
  const subject: ReferenceSubject = {
    object,
    cluster,
    clusterWords: clusterCell(object, cluster).tooltip,
    namespace: namespaceOf(object) ?? "",
  };
  const reference = referenceView(index, subject, kinds, bootstrap?.configRef);

  return {
    fields: templateFieldsOf(spec?.template),
    machineNames: written(fieldsOf(spec?.machineNaming)?.template),
    deletionOrder: written(fieldsOf(spec?.deletion)?.order),
    bootstrap: reference,
    // Only in the place of the reference, and never read (SPEC-0001, A3).
    dataSecretName: reference === undefined ? written(bootstrap?.dataSecretName) : undefined,
    infrastructure: referenceView(index, subject, kinds, template?.infrastructureRef),
  };
}

// The bound of the remediations of a MachineDeployment, `spec.remediation.maxInFlight` ("The details", 8), with the words
// of a percentage, which the caller gives by its kind.
export function boundOf(deployment: KubeObjectData, ofDesired: (percentage: string) => string): string {
  const most = amountOf(fieldsOf(fieldsOf(deployment.spec)?.remediation)?.maxInFlight);

  if (most === undefined) return MACHINE_DEPLOYMENT_DETAIL_WORDS.noBound;
  return most.endsWith("%") ? ofDesired(most) : MACHINE_DEPLOYMENT_DETAIL_WORDS.bound(most);
}

// What a name in a message opens on the page of one of the two kinds and in its panel (P11): an object of the other kind
// that the view read in the namespace, whatever the number of the kind that the message writes (`subjectKindsOf`), its
// details on the page of its kind; every other name is text.
export function replicaSubjectTarget(
  other: { readonly kind: "MachineDeployment" | "MachineSet"; readonly objects: readonly KubeObjectData[] },
  namespace: string,
  kind: string,
  name: string,
): SubjectTarget {
  const read =
    subjectKindsOf(other.kind).includes(kind) &&
    other.objects.some((object) => namespaceOf(object) === namespace && nameOf(object) === name);

  if (!read) return { form: "text" };
  return { form: other.kind === "MachineSet" ? "machine-set" : "machine-deployment", namespace, name };
}

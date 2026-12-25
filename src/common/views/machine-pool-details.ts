/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a MachinePool (SPEC-0010, "The details", P1), as pure functions of its row, the pool
// with what the status model returns for it, of the index of the context, of the kinds of a provider that the view
// read, and of how it read the infrastructure pool that the pool names (P6). They are one content wherever the details
// of a pool open: over the list of its page, in the panel in the details of the host, and in the tree of its Cluster,
// whose nodes have a result of their own for each object. A mark of state comes from `statusOf` and `conditionsOf`
// alone (SPEC-0003, "How a view uses it"): the counts, the versions, the names and the flags are facts of the pool.
//
// The functions return identities, never the target of a link: the caller opens a Cluster, a Machine or an object of a
// provider where its view does. The rows that the kinds with replicas share are those of `replica-sections.ts` (P2),
// the word of the counters, who sets the replicas and the ready Nodes those of `machine-pool-cells.ts` (P4, P7, P16),
// which the list calls too, and the references those of `reference-sections.ts`, which the details of a Machine call.

import { conditionViews, subjectKindsOf } from "./cluster-details";
import { controlledMachinesOf, machineRowOf, poolObjectPartOf } from "./context";
import {
  COUNTERS,
  clusterCell,
  countersLine,
  countersWordOf,
  machineKindOf,
  notReadWords,
  readyNodesRow,
  replicasSetBy,
} from "./machine-pool-cells";
import { machinePoolStatusSection } from "./node-details";
import { countOf, fieldsOf, labelOf, listOf, nameOf, namespaceOf, textOf } from "./objects";
import {
  clusterRefusal,
  failuresOf,
  flagOf,
  lookup,
  permissionOf,
  referenceView,
  unreadWhy,
} from "./reference-sections";
import { counterRows, templateFieldsOf, topologyRow, versionRows } from "./replica-sections";
import { addressOf } from "./tree-address";
import { countsOfObjects, countWords } from "./tree-rows";
import { MACHINE_DETAIL_WORDS, MACHINE_POOL_DETAIL_WORDS, MACHINE_POOL_WORDS } from "./words";

import type { KubeObjectData, MachineObject, MachinePoolObject } from "../status/index";
import type { ConditionView, SubjectTarget } from "./cluster-details";
import type { ContextIndex, MachinePoolRow, ProviderKindObjects, StatusMemo } from "./context";
import type { PlaceSection } from "./machine-details";
import type { InfrastructurePoolRead, MachineKindAnswer, ReadyNodesRow } from "./machine-pool-cells";
import type { NodeStatusSection } from "./node-details";
import type {
  ObjectReference,
  ReferenceResult,
  ReferenceSection,
  ReferenceSubject,
  Refused,
} from "./reference-sections";
import type { CounterRow, ReplicasSetBy, TemplateFields, TopologyRow, VersionRows } from "./replica-sections";

const CORE = "cluster.x-k8s.io";

// The labels that a topology gives the pools that it owns (SPEC-0001, R4.50 to R4.52).
const TOPOLOGY_OWNED = "topology.cluster.x-k8s.io/owned";
const TOPOLOGY_POOL_NAME = "topology.cluster.x-k8s.io/pool-name";

export interface MachinePoolDetailsInput {
  // The index of the context of the view: of the page of the MachinePools, of the read of one pool, or of the tree.
  readonly index: ContextIndex;
  readonly row: MachinePoolRow;
  readonly now: number;
  readonly memo: StatusMemo;
  // The kinds of a provider that the view read, by `group/kind`, among them those that the pool names.
  readonly kinds: ReadonlyMap<string, ProviderKindObjects> | undefined;
  // How the view read the infrastructure pool that the pool names, for the word of its counters (P4, P6).
  readonly infrastructure: InfrastructurePoolRead;
  // In the tree, what it computed for each of its nodes, by the identity of the node: the marks of the details are then
  // those of the rows of the tree. The other views have no node, and the model answers here for what they read.
  readonly statusOf?: (node: string) => ReferenceResult | undefined;
}

// Whether the pool is deleting, as the model says it, to which it gives no health (P17).
function isDeleting({ status }: MachinePoolRow): boolean {
  return status.health.health === "none" && status.health.because === "deleting";
}

function templateSpecOf(pool: MachinePoolObject): Readonly<Record<string, unknown>> | undefined {
  return fieldsOf(fieldsOf(fieldsOf(pool.spec)?.template)?.spec);
}

// Place ("The details", 3)

export interface MachinePoolPlace {
  // The Cluster that `spec.clusterName` names, as the section Place of a Machine holds it.
  readonly cluster: PlaceSection["cluster"];
  readonly topology: TopologyRow;
}

function placeSection(index: ContextIndex, { pool, cluster }: MachinePoolRow): MachinePoolPlace {
  const namespace = namespaceOf(pool) ?? "";

  return {
    cluster: {
      namespace,
      name: textOf(fieldsOf(pool.spec)?.clusterName) ?? "",
      read: cluster,
      ...clusterRefusal(index, cluster, namespace),
    },
    topology: topologyRow(
      labelOf(pool, TOPOLOGY_OWNED) !== undefined,
      labelOf(pool, TOPOLOGY_POOL_NAME),
      TOPOLOGY_POOL_NAME,
    ),
  };
}

// Replicas ("The details", 4)

export interface MachinePoolReplicas {
  // Desired first, which `setBy` follows, then Current, Ready, Available and Up to date.
  readonly counters: readonly CounterRow[];
  readonly setBy: ReplicasSetBy;
  // The last row, where the infrastructure pool names no kind (P16).
  readonly readyNodes: ReadyNodesRow | undefined;
  // For a pool that is deleting, that its numbers are those of the start of the deletion (fact 12).
  readonly asItWas: string | undefined;
}

// What the project counts in a counter of a pool, by what its infrastructure pool says of its Machines (P4): nothing of
// what the counters copy where the view does not know it, whose reason stands there instead.
function counterTooltip(label: (typeof COUNTERS)[number][0], answer: MachineKindAnswer): readonly string[] {
  const words = MACHINE_POOL_DETAIL_WORDS;

  if (answer.answer === "not-known" || answer.answer === "pending") {
    return [...(label === "Desired" ? [words.countsDesired] : []), ...countersLine(answer)];
  }

  const machines = answer.answer === "kind";

  switch (label) {
    case "Desired":
      return [words.countsDesired];
    case "Current":
      return [words.countsCurrent];
    case "Ready":
      return [machines ? words.countsReadyMachines : words.copiesCurrent(label)];
    case "Available":
      return [machines ? words.countsAvailableMachines : words.copiesCurrent(label)];
    case "Up to date":
      return [machines ? words.countsUpToDateMachines : words.copiesDesired];
  }
}

function replicasSection(row: MachinePoolRow, answer: MachineKindAnswer): MachinePoolReplicas {
  const { pool, cluster } = row;

  return {
    counters: counterRows(
      COUNTERS.map(([label, part, field]) => ({
        label,
        count: countOf(fieldsOf(pool[part])?.[field]),
        tooltip: counterTooltip(label, answer),
      })),
      countersWordOf(answer),
    ),
    setBy: replicasSetBy(pool, cluster),
    readyNodes: readyNodesRow(pool, answer),
    asItWas: isDeleting(row) ? MACHINE_POOL_DETAIL_WORDS.asItWas : undefined,
  };
}

// Nodes and Provider IDs ("The details", 5 and 11; P8)

// How many names a list shows, and how many each press of its button adds (P8).
const NAMES_SHOWN = 20;
const NAMES_ADDED = 500;

// How many names of a list show after so many presses of "Show <n> more", and the number that the next press adds, 0
// when all of them show: a pool of 10,000 Nodes never draws 10,000 rows at once.
export function namesShown(total: number, presses: number): { readonly shown: number; readonly more: number } {
  const shown = Math.min(total, NAMES_SHOWN + presses * NAMES_ADDED);

  return { shown, more: Math.min(NAMES_ADDED, total - shown) };
}

export interface MachinePoolNodes {
  // The names of `status.nodeRefs`, in the order of the status, which is that of the provider IDs (fact 7); undefined
  // for a reference with no name, which counts and reads N/A.
  readonly names: readonly (string | undefined)[];
  // Why it has no Node reference, from the fields of the pool alone; undefined with one.
  readonly none: string | undefined;
}

export interface MachinePoolProviderIds {
  readonly ids: readonly string[];
  // The number of the Node references, which the section shows beside that of the provider IDs, with nothing derived
  // from their difference: the references are not rewritten in the cases of fact 7.
  readonly nodes: number;
}

// Why a pool has no Node reference (P8), the first of the four that holds.
function noNodesWords(row: MachinePoolRow, providerIds: number): string {
  if (isDeleting(row)) return MACHINE_POOL_DETAIL_WORDS.noNodesDeleting;
  if (countOf(fieldsOf(row.pool.spec)?.replicas) === 0) return MACHINE_POOL_DETAIL_WORDS.noNodesAsked;
  return providerIds === 0
    ? MACHINE_POOL_DETAIL_WORDS.noNodesNoProviderID
    : MACHINE_POOL_DETAIL_WORDS.noNodesOfProviderIDs(providerIds);
}

function nodesSections(row: MachinePoolRow): Pick<MachinePoolDetails, "nodes" | "providerIds"> {
  const { pool } = row;
  const names = listOf(fieldsOf(pool.status)?.nodeRefs).map((entry) => textOf(fieldsOf(entry)?.name) || undefined);
  const ids = listOf(fieldsOf(pool.spec)?.providerIDList).flatMap((id) => textOf(id) || []);

  return {
    nodes: { names, none: names.length === 0 ? noNodesWords(row, ids.length) : undefined },
    // With neither, the section of the Nodes says that the pool lists no provider ID, and this one has nothing to show.
    providerIds: ids.length === 0 && names.length === 0 ? undefined : { ids, nodes: names.length },
  };
}

// Machines ("The details", 6; P9)

export type MachinePoolMachines =
  // The Machines are still loading, or the pool has none and the read that says why is pending: the spinner.
  | { readonly state: "pending" }
  // The Machines that the pool controls, counted by their health, worst first.
  | {
      readonly state: "counted";
      readonly total: number;
      // As `3 Machines: 1 Unhealthy, 2 Healthy`; undefined while one of them waits for an input of the model, when the
      // spinner stands in the place of the counts.
      readonly counts: string | undefined;
      readonly tooltip: string;
      // "kept by its provider as <Kind>", when the infrastructure pool names the kind.
      readonly keptAs: string | undefined;
    }
  // No Machine: one of the sentences of P9, the lines of its tooltip, what follows from it, and, for the third, why the
  // view does not know whether the provider keeps Machines.
  | {
      readonly state: "none";
      readonly sentence: string;
      readonly tooltip: readonly string[];
      readonly why: string | undefined;
    }
  // The Machines of the namespace are not read (SPEC-0005, P12).
  | ({ readonly state: "not-read"; readonly why: string } & Refused);

function machinesSection(input: MachinePoolDetailsInput, answer: MachineKindAnswer): MachinePoolMachines {
  const { index, row, now, memo, statusOf } = input;
  const { pool, status } = row;
  const namespace = namespaceOf(pool) ?? "";
  // By the owner reference with `controller` set, never by the label of the pool, which is a hash for a long name and
  // which a Machine with no controller can carry (P9, fact 8).
  const machines = controlledMachinesOf(index, pool, CORE, namespace);

  if (machines === "pending") return { state: "pending" };
  if (machines === "held") {
    const failures = failuresOf(index.objects.reads, index.objects.machines.key, namespace);

    return {
      state: "not-read",
      why: unreadWhy("kind-not-read"),
      messages: failures.map((failure) => failure.message),
      permission: permissionOf("machines", CORE, failures),
    };
  }
  if (typeof machines === "string") {
    return {
      state: "not-read",
      why: MACHINE_POOL_DETAIL_WORDS.machinesOutside,
      messages: [],
      permission: undefined,
    };
  }
  if (machines.length > 0) {
    // The result of its node in the tree, else that of its row on the page of the Machines.
    const resultOf = (machine: MachineObject) =>
      statusOf?.(addressOf(CORE, "Machine", nameOf(machine) ?? "")) ?? machineRowOf(index, machine, now, memo);
    const counts = countsOfObjects(machines.map(resultOf));

    return {
      state: "counted",
      total: machines.length,
      counts: counts.pending ? undefined : countWords(counts, { one: "Machine", many: "Machines" }),
      tooltip: MACHINE_POOL_DETAIL_WORDS.machinesCounted,
      keptAs: answer.answer === "kind" ? MACHINE_POOL_DETAIL_WORDS.machinesKeptAs(answer.kind) : undefined,
    };
  }

  const deleting = isDeleting(row);

  // A pool that is deleting awaits no Machine, and stays until its infrastructure pool is gone: "None yet" is false
  // there, an infrastructure pool that is not found is no fault to report, and the controller writes no counter for a
  // tooltip to explain (P9, "Notes and deviations"; fact 12). That its provider keeps none holds whatever the pool does.
  if (deleting && (answer.answer === "kind" || answer.answer === "not-known")) {
    return { state: "none", sentence: MACHINE_POOL_DETAIL_WORDS.machinesDeleting, tooltip: [], why: undefined };
  }

  switch (answer.answer) {
    case "pending":
      return { state: "pending" };
    case "none":
      return {
        state: "none",
        sentence: MACHINE_POOL_DETAIL_WORDS.machinesNone,
        tooltip: deleting
          ? []
          : [
              MACHINE_POOL_DETAIL_WORDS.machinesNoneNote,
              // Only while the model says so: a pool at 0 replicas with no Machine is Healthy (SPEC-0003, P10).
              ...(status.notes.some((note) => note.code === "no-machine")
                ? [MACHINE_POOL_DETAIL_WORDS.machinesNoneUnknown]
                : []),
            ],
        why: undefined,
      };
    case "kind":
      // Nor does "yet" hold for a pool that is asked no replica (P9, "Notes and deviations").
      if (countOf(fieldsOf(pool.spec)?.replicas) === 0) {
        return { state: "none", sentence: MACHINE_POOL_DETAIL_WORDS.machinesAsked, tooltip: [], why: undefined };
      }
      return {
        state: "none",
        sentence: MACHINE_POOL_DETAIL_WORDS.machinesNotYet(answer.kind),
        tooltip: [MACHINE_POOL_DETAIL_WORDS.machinesNotYetNote],
        why: undefined,
      };
    case "not-known":
      return {
        state: "none",
        sentence: MACHINE_POOL_DETAIL_WORDS.machinesNotKnown,
        tooltip: [],
        why: answer.cause === "wrong-type" ? MACHINE_POOL_WORDS.wrongType : notReadWords(answer.why),
      };
  }
}

// Bootstrap and Infrastructure ("The details", 8 and 9; P11, P15)

// The reference of the pool to its bootstrap config or to its infrastructure pool, with what the model computes for
// the object, for its mark and its issues: that of its node in the tree; elsewhere that of the object of a provider
// that the view read, and none for the bootstrap config of the project, which only the tree reads.
function referenceOf(
  input: MachinePoolDetailsInput,
  role: "bootstrap-config" | "infrastructure-machine-pool",
  value: unknown,
): ObjectReference | undefined {
  const { index, row, now, memo, kinds, statusOf } = input;
  const { pool, cluster } = row;
  const namespace = namespaceOf(pool) ?? "";
  const subject: ReferenceSubject = { object: pool, cluster, clusterWords: clusterCell(row).tooltip, namespace };
  const view = referenceView(index, subject, kinds, value);

  if (view === undefined) return undefined;

  const ofNode = statusOf?.(addressOf(view.group, view.kind, view.name));

  if (ofNode !== undefined) return { ...view, result: { status: ofNode.status, pending: ofNode.pending } };
  if (view.form === "node") return view;

  const found = lookup(
    index.objects.reads,
    kinds,
    { apiGroup: view.group, kind: view.kind, name: view.name },
    namespace,
  );

  if (found.state !== "found" || found.resolution.state !== "resolved") return view;

  const { status, pending } = poolObjectPartOf(index, row, found.object, found.resolution, role, now, memo);

  return { ...view, result: { status, pending } };
}

function bootstrapSection(input: MachinePoolDetailsInput): ReferenceSection | undefined {
  const { pool } = input.row;
  const bootstrap = fieldsOf(templateSpecOf(pool)?.bootstrap);
  const reference = referenceOf(input, "bootstrap-config", bootstrap?.configRef);
  const dataSecretName = textOf(bootstrap?.dataSecretName) || undefined;

  if (reference === undefined && dataSecretName === undefined) return undefined;

  const answer = flagOf(pool, "bootstrapDataSecretCreated");

  return {
    reference,
    ...(reference !== undefined || dataSecretName === undefined
      ? {}
      : { noReference: MACHINE_POOL_DETAIL_WORDS.userDataSecret(dataSecretName) }),
    ...(dataSecretName === undefined ? {} : { dataSecretName }),
    flag: {
      label: MACHINE_DETAIL_WORDS.dataSecretCreated,
      answer,
      // Its No needs no word, also with a data Secret of the user, for which the controller writes the flag at once
      // (fact 10).
      tooltip: answer.answer === "Unknown" ? MACHINE_POOL_DETAIL_WORDS.noStatus : undefined,
    },
  };
}

function infrastructureSection(input: MachinePoolDetailsInput): ReferenceSection | undefined {
  const { pool } = input.row;
  const reference = referenceOf(input, "infrastructure-machine-pool", templateSpecOf(pool)?.infrastructureRef);

  if (reference === undefined) return undefined;

  const answer = flagOf(pool, "infrastructureProvisioned");

  return {
    reference,
    flag: {
      label: MACHINE_DETAIL_WORDS.provisioned,
      answer,
      // It names no release: the view does not read which one runs, and those reviewed differ (fact 10).
      tooltip:
        answer.answer === "No"
          ? MACHINE_POOL_DETAIL_WORDS.notProvisioned
          : answer.answer === "Unknown"
            ? MACHINE_POOL_DETAIL_WORDS.noStatus
            : undefined,
    },
  };
}

// Template ("The details", 10)

export interface MachinePoolTemplate {
  // The fields of its template, whose rows `templateRows` of `replica-sections.ts` makes for a MachinePool, with the
  // durations of the host.
  readonly fields: TemplateFields;
  // `spec.failureDomains` of the pool as written, the row of its own spec; empty while it is unset.
  readonly failureDomains: readonly string[];
}

// The details

export interface MachinePoolDetails {
  readonly pool: MachinePoolObject;
  readonly place: MachinePoolPlace;
  readonly status: NodeStatusSection;
  readonly replicas: MachinePoolReplicas;
  readonly nodes: MachinePoolNodes;
  readonly machines: MachinePoolMachines;
  readonly versions: VersionRows;
  // Undefined for a pool that names neither a bootstrap config nor a data Secret.
  readonly bootstrap: ReferenceSection | undefined;
  readonly infrastructure: ReferenceSection | undefined;
  readonly template: MachinePoolTemplate;
  // Undefined for a pool with no provider ID and no Node reference.
  readonly providerIds: MachinePoolProviderIds | undefined;
  readonly conditions: readonly ConditionView[] | undefined;
}

// The details of a MachinePool, every section of them. A section that is undefined is left out by the component.
export function machinePoolDetailsOf(input: MachinePoolDetailsInput): MachinePoolDetails {
  const { index, row, infrastructure } = input;
  const { pool } = row;
  const spec = fieldsOf(pool.spec);
  const answer = machineKindOf(infrastructure);

  return {
    pool,
    place: placeSection(index, row),
    status: machinePoolStatusSection(row, answer),
    replicas: replicasSection(row, answer),
    ...nodesSections(row),
    machines: machinesSection(input, answer),
    versions: versionRows({
      wanted: templateSpecOf(pool)?.version,
      versions: fieldsOf(pool.status)?.versions,
      word: countersWordOf(answer),
      noneWhy: MACHINE_POOL_WORDS.notWritten,
    }),
    bootstrap: bootstrapSection(input),
    infrastructure: infrastructureSection(input),
    template: {
      fields: templateFieldsOf(spec?.template),
      failureDomains: listOf(spec?.failureDomains).flatMap((domain) => textOf(domain) || []),
    },
    conditions: conditionViews(row.conditions),
  };
}

// What a name in a message opens on the page of the MachinePools and in the panel (P14): a MachinePool that the view
// read in the namespace of the pool, whose messages name the objects of their namespace with no namespace, opens its
// details on that page, whatever the number of the kind that the message writes (`subjectKindsOf`); every other name is
// text, as in the details of a Machine. In the tree the names open their nodes, as in every message there.
export function poolSubjectTarget(
  pools: readonly KubeObjectData[],
  namespace: string,
  kind: string,
  name: string,
): SubjectTarget {
  const read =
    subjectKindsOf("MachinePool").includes(kind) &&
    pools.some((pool) => namespaceOf(pool) === namespace && nameOf(pool) === name);

  return read ? { form: "machine-pool", namespace, name } : { form: "text" };
}

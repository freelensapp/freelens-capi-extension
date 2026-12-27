/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The rule of a ClusterResourceSet, and its binding, which has no status (SPEC-0003, "The rule of each kind",
// ClusterResourceSet; SPEC-0001, R2.84, R2.85, R3.17 and H1).
//
// `ResourcesApplied` sums it up, with its bindings (P12). The project sets it `True` with a resource missing, and
// records that resource only by the absence of an entry in the binding of the Cluster (R2.84), while a failed apply
// records `applied` false. So a ClusterResourceSet whose `ResourcesApplied` is `True` is Degraded when, in a binding
// that holds an entry for it, a resource of its `spec.resources` has no entry or has `applied` false, and Healthy
// otherwise, with the result Cluster by Cluster. With no entry in any binding and no `ResourcesApplied`, it is
// Unknown, with the note that it applied to no Cluster; without the bindings from the view, its health rests on
// `ResourcesApplied` alone, with the note that they were not read.
//
// The controller writes the entry of a Cluster before it tries to reach it, and reports one that it cannot reach
// yet as `ResourcesApplied` `False` `InternalError`, the reason it also writes when it cannot list the Clusters or
// read a resource: the ClusterResourceSet then reads Unhealthy, as the project says (D1).
//
// The result gives, for each binding, the state of each resource in the five cases of SPEC-0014, P5, with the time of
// its last try (SPEC-0014, P6). Of the hash of an entry it reads whether it is there, which tells an apply that failed
// from a content that could not be read, never what it is. A resource missing or not applied in a Cluster that the
// ClusterResourceSet does not reach now, as the view says it, is no issue, since nothing will apply it; nor is one that
// the ClusterResourceSet no longer names. A binding of which the view does not say it counts.

import { parseTime } from "../parsers/time";
import { conditionOf } from "./conditions";
import { fieldOf, readFields, readFlag, readList, readText, UNREADABLE } from "./fields";
import { identityOf, noStatusRule, unknownHealth, wordOf } from "./health";

import type { Fields, Unreadable } from "./fields";
import type {
  AppliedToCluster,
  HealthBasis,
  HealthInput,
  HealthOutcome,
  Issue,
  KindRule,
  Note,
  RecordedResource,
  RecordedState,
} from "./health";
import type { BindingInput, KubeObjectData } from "./types";

interface Resource {
  readonly kind: string;
  readonly name: string;
}

// A list of objects, each read as fields; unreadable when the list or one of its entries is.
function readEntries(value: unknown): readonly Fields[] | Unreadable {
  const list = readList(value);
  const entries: Fields[] = [];

  if (list === UNREADABLE) return UNREADABLE;
  for (const entry of list ?? []) {
    const fields = readFields(entry);

    if (fields === undefined || fields === UNREADABLE) return UNREADABLE;
    entries.push(fields);
  }
  return entries;
}

// A kind and a name, as `spec.resources` and the entries of a binding name a resource.
function resourceOf(fields: Fields): Resource | Unreadable {
  const kind = readText(fields.kind);
  const name = readText(fields.name);

  return typeof kind === "string" && typeof name === "string" ? { kind, name } : UNREADABLE;
}

function resourcesOf(spec: Fields | undefined): readonly Resource[] | Unreadable {
  const entries = readEntries(fieldOf(spec, "resources"));
  const resources = entries === UNREADABLE ? [] : entries.map(resourceOf);

  return entries === UNREADABLE || resources.includes(UNREADABLE) ? UNREADABLE : (resources as Resource[]);
}

function isSame(one: Resource, other: Resource): boolean {
  return one.kind === other.kind && one.name === other.name;
}

// What the binding of one Cluster records for a resource of the ClusterResourceSet: missing without an entry, else its
// `applied`, and the hash when it is false: the project writes one for an apply that failed, and none for a content
// that it could not read (SPEC-0014, facts 5 and 6).
function stateOf(resource: Resource, recorded: readonly Fields[]): RecordedResource | Unreadable {
  const entry = recorded.find((fields) => {
    const named = resourceOf(fields);

    return named !== UNREADABLE && isSame(named, resource);
  });

  if (entry === undefined) return { ...resource, state: "missing", time: parseTime(undefined) };

  const applied = readFlag(entry.applied);
  const hash = readText(entry.hash);
  const hashed = hash !== undefined && hash !== UNREADABLE && hash !== "";

  if (applied === UNREADABLE) return UNREADABLE;
  return {
    ...resource,
    state: applied === true ? "applied" : hashed ? "not applied" : "content not read",
    time: parseTime(entry.lastAppliedTime),
  };
}

// The entries of the resources that the ClusterResourceSet no longer names, which nothing removes, whatever they record
// (SPEC-0014, fact 10); one whose kind or name cannot be read names no resource, and is left out.
function noLongerNamed(resources: readonly Resource[], recorded: readonly Fields[]): RecordedResource[] {
  return recorded.flatMap((fields): RecordedResource[] => {
    const named = resourceOf(fields);

    return named === UNREADABLE || resources.some((resource) => isSame(resource, named))
      ? []
      : [{ ...named, state: "no longer named", time: parseTime(fields.lastAppliedTime) }];
  });
}

// What the binding of one Cluster records for the ClusterResourceSet: undefined when it holds no entry for it.
function appliedTo(
  input: BindingInput,
  owner: string,
  resources: readonly Resource[],
): AppliedToCluster | undefined | Unreadable {
  const spec = readFields(input.binding.spec);
  const cluster = readText(fieldOf(spec, "clusterName"));
  const entries = readEntries(fieldOf(spec, "bindings"));

  if (spec === UNREADABLE || cluster === UNREADABLE || entries === UNREADABLE) return UNREADABLE;

  const entry = entries.find((fields) => readText(fields.clusterResourceSetName) === owner);
  const recorded = readEntries(entry?.resources);

  if (entry === undefined) return undefined;
  if (recorded === UNREADABLE) return UNREADABLE;

  const states = resources.map((resource) => stateOf(resource, recorded));

  return states.includes(UNREADABLE)
    ? UNREADABLE
    : {
        cluster,
        reached: input.reached,
        resources: [...(states as RecordedResource[]), ...noLongerNamed(resources, recorded)],
      };
}

// What the issue of a resource says of its state, or undefined when the state is none (SPEC-0014, P6): a content that
// could not be read was not applied.
const ISSUE_STATES: Readonly<Record<RecordedState, "not applied" | "missing" | undefined>> = {
  applied: undefined,
  "not applied": "not applied",
  "content not read": "not applied",
  missing: "missing",
  "no longer named": undefined,
};

// What each binding records for the ClusterResourceSet of a name, those that hold no entry for it left out.
function recordedIn(
  bindings: readonly BindingInput[],
  owner: string | undefined,
  resources: readonly Resource[],
): readonly AppliedToCluster[] | Unreadable {
  const clusters: AppliedToCluster[] = [];

  for (const binding of bindings) {
    const applied = owner === undefined ? undefined : appliedTo(binding, owner, resources);

    if (applied === UNREADABLE) return UNREADABLE;
    if (applied !== undefined) clusters.push(applied);
  }
  return clusters;
}

// What each binding records for a ClusterResourceSet, whatever its health is: a deleting one has none, and its Clusters
// are still counted (SPEC-0014, P2, P5). Undefined when a field that says it cannot be read.
export function appliedToClustersOf(
  set: KubeObjectData,
  bindings: readonly BindingInput[],
): readonly AppliedToCluster[] | undefined {
  const spec = readFields(set.spec);
  const resources = spec === UNREADABLE ? UNREADABLE : resourcesOf(spec);
  const clusters = resources === UNREADABLE ? UNREADABLE : recordedIn(bindings, identityOf(set).name, resources);

  return clusters === UNREADABLE ? undefined : clusters;
}

function clusterResourceSetHealth(input: HealthInput): HealthOutcome {
  const condition = conditionOf(input.conditions, "ResourcesApplied");
  const resources = resourcesOf(input.spec);
  const bindings = input.context.bindings;

  if (resources === UNREADABLE) {
    return { health: unknownHealth(), notes: [{ code: "field-unreadable", field: "spec.resources" }] };
  }
  if (bindings === undefined) {
    const restsOn: HealthBasis = { form: "bindings", condition, clusters: undefined };

    return {
      health: { health: wordOf(condition, []), restsOn, issues: [] },
      notes: [{ code: "input-not-given", input: "bindings" }],
    };
  }

  const clusters = recordedIn(bindings, identityOf(input.object).name, resources);

  if (clusters === UNREADABLE) {
    return { health: unknownHealth(), notes: [{ code: "field-unreadable", field: "bindings.spec.bindings" }] };
  }

  const restsOn: HealthBasis = { form: "bindings", condition, clusters };
  // A Cluster that the ClusterResourceSet does not reach now holds no issue (SPEC-0014, P6).
  const issues: Issue[] = clusters
    .filter(({ reached }) => reached !== false)
    .flatMap(({ cluster, resources: states }) =>
      states.flatMap(({ kind, name, state: recorded }): Issue[] => {
        const state = ISSUE_STATES[recorded];

        return state === undefined ? [] : [{ form: "resource", cluster, kind, name, state }];
      }),
    );
  const notes: Note[] = condition === undefined && clusters.length === 0 ? [{ code: "applied-to-no-cluster" }] : [];

  return { health: { health: wordOf(condition, issues), restsOn, issues }, notes };
}

export const CLUSTER_RESOURCE_SET_RULE: KindRule = {
  kind: "ClusterResourceSet",
  apiVersion: "addons.cluster.x-k8s.io/v1beta2",
  hasStatus: true,
  summary: ["ResourcesApplied"],
  provider: "cluster-api",
  pause: "object",
  observedGeneration: "status",
  followsWorkloadCluster: false,
  deprecatedFailure: false,
  health: clusterResourceSetHealth,
};

export const CLUSTER_RESOURCE_SET_BINDING_RULE: KindRule = noStatusRule(
  "ClusterResourceSetBinding",
  "addons.cluster.x-k8s.io/v1beta2",
);

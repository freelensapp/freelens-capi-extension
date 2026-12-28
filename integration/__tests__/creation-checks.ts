/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps of the form that creates a Cluster decide (SPEC-0024, D1 to D5, R1, R2), apart from the app: the requests
// that are no GET, the Cluster read back against the pane, what the cluster adds, where a value leaked, and whether the
// network add-on is to be applied again. Its unit cases are in `test/creation-checks.test.ts`. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

import { load } from "js-yaml";
import { ACCESS_REVIEWS } from "./actions-page";
import { clustersPathOf } from "./creation-page";
import { API_KUBE_PREFIX } from "./expected-refusals";
import { writesOfAnyGroup } from "./tree-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

/** A request of the frame that is no GET, with its path on the frame, its query and its body. */
export interface CreationRequest {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: unknown;
}

const DRY_RUN = "?dryRun=All";

type Fields = Readonly<Record<string, unknown>>;

function fieldsOf(value: unknown): Fields | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Fields) : undefined;
}

// A value as text, the keys of its objects in one order, so that two that differ in that order alone are equal.
function canonical(value: unknown): string {
  return (
    JSON.stringify(value, (_key, each: unknown) => {
      const fields = fieldsOf(each);

      return fields === undefined
        ? each
        : Object.fromEntries(Object.entries(fields).sort(([one], [other]) => (one < other ? -1 : 1)));
    }) ?? "not there"
  );
}

/** The requests that are no GET among those recorded, but the metrics of the host (`writesOfAnyGroup`), each whole. */
export function creationRequestsOf(
  requests: readonly { readonly method: string; readonly url: string; readonly body?: string }[],
): CreationRequest[] {
  return writesOfAnyGroup(requests).map((request) => {
    const { pathname, search } = new URL(request.url);
    const { body } = request as { readonly body?: string };

    return { method: request.method, path: pathname, query: search, body: parsed(body) };
  });
}

// The body as JSON; its text when it is none, which no request of the form has.
function parsed(body: string | undefined): unknown {
  if (body === undefined) return undefined;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

/** The question about the permission in a namespace: with no name, which a create has not (P14). */
export function creationReviewOf(namespace: string): CreationRequest {
  return {
    method: "POST",
    path: `${API_KUBE_PREFIX}${ACCESS_REVIEWS}`,
    query: "",
    body: {
      apiVersion: "authorization.k8s.io/v1",
      kind: "SelfSubjectAccessReview",
      spec: { resourceAttributes: { verb: "create", group: "cluster.x-k8s.io", resource: "clusters", namespace } },
    },
  };
}

const namespaceOfBody = (body: unknown) => fieldsOf(fieldsOf(body)?.metadata)?.namespace;
const lineOf = ({ method, path, query }: CreationRequest) => `${method} ${path}${query}`;

/**
 * What is wrong in the requests of a creation: one review for each namespace from each form that was opened, dry runs in
 * those namespaces, and `creates` real POSTs, each with a dry run of the same body before it. Any other request that is no
 * GET is wrong.
 */
export function creationRequestProblems(
  requests: readonly CreationRequest[],
  expected: { readonly namespaces: readonly string[]; readonly creates: number; readonly forms?: number },
): string[] {
  const { forms = 1 } = expected;
  const problems: string[] = [];
  const checked = new Set<string>();
  let creates = 0;
  const reviews = new Map<string, number>();

  for (const request of requests) {
    const namespace = expected.namespaces.find((each) => request.path === `${API_KUBE_PREFIX}${clustersPathOf(each)}`);
    const reviewed = expected.namespaces.find((each) => canonical(request) === canonical(creationReviewOf(each)));

    if (reviewed !== undefined) {
      reviews.set(reviewed, (reviews.get(reviewed) ?? 0) + 1);
    } else if (request.method !== "POST" || namespace === undefined || !["", DRY_RUN].includes(request.query)) {
      problems.push(`a request that no step names: ${lineOf(request)}`);
    } else {
      if (namespaceOfBody(request.body) !== namespace) {
        problems.push(`${lineOf(request)} has a body of the namespace ${String(namespaceOfBody(request.body))}`);
      }
      if (request.query === DRY_RUN) checked.add(canonical(request.body));
      else {
        creates += 1;
        if (!checked.has(canonical(request.body)))
          problems.push(`${lineOf(request)} was sent with no dry run of its body`);
      }
    }
  }
  for (const namespace of expected.namespaces) {
    const count = reviews.get(namespace) ?? 0;

    if (count !== forms) problems.push(`${count} reviews of the permission in ${namespace}, not ${forms}`);
  }
  if (creates !== expected.creates) problems.push(`${creates} Clusters were sent, not ${expected.creates}`);
  return problems;
}

/** The object that the pane shows, read from its YAML by the reader of the library that writes it. */
export function objectOfPane(text: string): unknown {
  return load(text);
}

// What the API server writes in a Cluster that nobody else touched.
const OF_THE_SERVER = ["uid", "creationTimestamp", "generation", "managedFields", "resourceVersion"];

/**
 * Where the Cluster read back differs from the object of the pane, but for what the API server writes. The definition of
 * the Clusters has no default of its own (cluster-api-v1.15.1:core/config/crd/bases/cluster.x-k8s.io_clusters.yaml), so
 * on the cluster of the definitions nothing else may be there.
 */
export function createdClusterProblems(shown: unknown, created: KubeObject): string[] {
  const { status: _status, ...rest } = created as unknown as Fields;
  const metadata = Object.fromEntries(
    Object.entries(fieldsOf(rest.metadata) ?? {}).filter(([key]) => !OF_THE_SERVER.includes(key)),
  );

  return differences("", shown, { ...rest, metadata }, "both");
}

/** Where the Cluster read back lost or changed a value that was sent; what the project adds is no problem (R2). */
export function sentValueProblems(sent: unknown, created: unknown): string[] {
  return differences("", sent, created, "sent");
}

function differences(path: string, one: unknown, other: unknown, of: "both" | "sent"): string[] {
  const [fields, found] = [fieldsOf(one), fieldsOf(other)];

  if (fields !== undefined && found !== undefined) {
    const keys = of === "both" ? [...new Set([...Object.keys(fields), ...Object.keys(found)])] : Object.keys(fields);

    return keys.flatMap((key) => differences(path === "" ? key : `${path}.${key}`, fields[key], found[key], of));
  }
  if (Array.isArray(one) && Array.isArray(other)) {
    const length = of === "both" ? Math.max(one.length, other.length) : one.length;

    return Array.from({ length }).flatMap((_, index) => differences(`${path}[${index}]`, one[index], other[index], of));
  }
  return canonical(one) === canonical(other)
    ? []
    : [`${path}: ${canonical(one)} was shown, ${canonical(other)} is there`];
}

interface SetVariable {
  readonly name: string;
  readonly value: unknown;
}

const variablesOf = (cluster: unknown): readonly SetVariable[] =>
  (fieldsOf(fieldsOf(fieldsOf(cluster)?.spec)?.topology)?.variables ?? []) as readonly SetVariable[];

/**
 * The lines that "The cluster adds" must have, from the Cluster read back: each variable that was not sent, and each
 * member of a value that was sent without it, `network.mtu: 1500`, sorted (P8, F11).
 */
export function addedLines(sent: unknown, created: unknown): string[] {
  const given = new Map(variablesOf(sent).map(({ name, value }) => [name, value]));

  return variablesOf(created)
    .flatMap(({ name, value }) =>
      given.has(name) ? addedWithin(name, given.get(name), value) : [lineOfValue(name, value)],
    )
    .sort();
}

function addedWithin(label: string, sent: unknown, found: unknown): string[] {
  const [fields, members] = [fieldsOf(sent), fieldsOf(found)];

  if (fields === undefined || members === undefined) return [];
  return Object.entries(members).flatMap(([key, value]) =>
    Object.hasOwn(fields, key)
      ? addedWithin(`${label}.${key}`, fields[key], value)
      : [lineOfValue(`${label}.${key}`, value)],
  );
}

const lineOfValue = (label: string, value: unknown) =>
  `${label}: ${typeof value === "string" && value !== "" ? value : JSON.stringify(value)}`;

/** Where one of these texts was found, of the places that must not hold it (P13): one line for each. */
export function leakProblems(texts: readonly string[], places: Readonly<Record<string, string>>): string[] {
  return Object.entries(places).flatMap(([place, held]) =>
    texts
      // An address holds a text in the form that an address gives it.
      .filter((text) => held.includes(text) || held.includes(encodeURIComponent(text)))
      .map((text) => `${place} holds "${text}"`),
  );
}

/**
 * Whether the network add-on was applied before the control plane Machine of now was made: that Machine was replaced, and
 * the one that had the add-on is gone, so its binding is deleted once for the project to apply it again (F8, R2).
 */
export function appliedBeforeReplaced(applied: string | undefined, machines: readonly KubeObject[]): boolean {
  const made = machines.map(({ metadata }) => Date.parse(String(metadata.creationTimestamp)));

  return applied !== undefined && applied !== "" && made.length > 0 && Date.parse(applied) < Math.max(...made);
}

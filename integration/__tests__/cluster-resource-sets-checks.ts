/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the ClusterResourceSets expects of its objects and decides from what it reads in the frame of a
// cluster (SPEC-0014, "In Freelens", case 1 for the list), as pure functions, which their unit test checks with no app.
// The rows are worked out here from the objects themselves, by the rules of P2, P5 and P6 written a second time, with
// their words by hand and nothing of the views or of the status model: what they show would otherwise prove itself. Each
// check returns what differs, empty when nothing does. Its name does not match `*.tests.ts`, so Vitest does not collect
// it as a session.

import { kubeadmTemplateRequests } from "./cluster-classes-checks";
import { activityProblems, orderProblems } from "./machines-checks";
import { kubeadmConfigRequests, requestLines, secretRequests, v1beta1Requests } from "./request-checks";
import { writesOfAnyGroup } from "./tree-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { ReadClusterResourceSetDetails, ReadClusterResourceSetRow } from "./cluster-resource-sets-page";
import type { RecordedRequest } from "./request-checks";

interface Resource {
  readonly kind: string;
  readonly name: string;
}

interface SetSpec {
  readonly clusterSelector?: { readonly matchLabels?: Readonly<Record<string, string>>; matchExpressions?: unknown };
  readonly resources?: readonly Resource[];
  readonly strategy?: string;
}

interface Condition {
  readonly type: string;
  readonly status?: string;
  readonly reason?: string;
  readonly message?: string;
}

interface SetStatus {
  readonly conditions?: readonly Condition[];
  readonly deprecated?: { readonly v1beta1?: { readonly conditions?: readonly Condition[] } };
}

interface BindingSpec {
  readonly clusterName?: string;
  readonly bindings?: readonly {
    readonly clusterResourceSetName: string;
    readonly resources?: readonly (Resource & { readonly applied?: boolean })[];
  }[];
}

/** What the list and the details must show of a ClusterResourceSet. */
export interface ExpectedClusterResourceSet {
  readonly name: string;
  readonly namespace: string;
  readonly clusters: string;
  // The lines of the tooltip of the Clusters cell.
  readonly clustersTooltip: readonly string[];
  // The number that its column sorts by, the Clusters reached where a resource is not applied.
  readonly notComplete: number;
  // The Clusters that it is of, those that it reaches and those whose binding names it (P5).
  readonly of: readonly string[];
  readonly resources: string;
  readonly strategy: string;
  readonly activities: readonly string[];
  readonly health: string;
  readonly stale: boolean;
  readonly status: string;
  // What the Status section says of the condition that sums it up, and the types of its conditions.
  readonly restsOn: string;
  readonly conditions: readonly string[];
}

// The words of the last failure of P6, by the reason of the deprecated `ResourcesApplied`.
const LAST_FAILURES: Readonly<Record<string, string>> = {
  ClusterMatchFailed: "The Clusters that it selects could not be listed",
  RetrievingResourceFailed: "A resource could not be read",
  WrongSecretType: "A Secret is not of the type addons.cluster.x-k8s.io/resource-set",
  RemoteClusterClientFailed: "A workload cluster could not be reached",
  ApplyFailed: "A resource could not be applied to a workload cluster",
};

const PAUSED_ANNOTATION = "cluster.x-k8s.io/paused";

// Whether a set selects a Cluster, by the labels of its selector alone, which is all that the objects of the session
// write: an empty selector selects none.
function selects(set: KubeObject, cluster: KubeObject): boolean {
  const { matchLabels = {}, matchExpressions } = (set.spec as SetSpec).clusterSelector ?? {};
  const labels = Object.entries(matchLabels);

  if (matchExpressions !== undefined) throw new Error(`The selector of ${set.metadata.name} has expressions`);
  return labels.length > 0 && labels.every(([label, value]) => cluster.metadata.labels?.[label] === value);
}

// The names as the views list them: the first three, then how many more.
function firstOf(names: readonly string[]): string {
  const parts = names.length > 3 ? [...names.slice(0, 3), `${names.length - 3} more`] : [...names];
  const last = parts.pop() ?? "";

  return parts.length === 0 ? last : `${parts.join(", ")} and ${last}`;
}

// The health by the rule of the project and of P6: `ResourcesApplied`, or Degraded when it is `True` and a resource is
// not applied in a Cluster that the set still reaches; none while the set is deleting.
function healthOf(deleting: boolean, applied: Condition | undefined, issues: readonly string[]): string {
  if (deleting) return "N/A";
  if (applied?.status === "False") return "Unhealthy";
  if (applied?.status !== "True") return "Unknown";
  return issues.length > 0 ? "Degraded" : "Healthy";
}

function expectedOf(
  set: KubeObject,
  clusters: readonly KubeObject[],
  bindings: readonly KubeObject[],
): ExpectedClusterResourceSet {
  const { name, namespace = "" } = set.metadata;
  const { resources = [], strategy = "" } = set.spec as SetSpec;
  const { conditions = [], deprecated } = (set.status ?? {}) as SetStatus;
  const near = (object: KubeObject) => object.metadata.namespace === namespace;
  // The entry of the set in the binding of each Cluster that has one.
  const entries = new Map(
    bindings.filter(near).flatMap((binding) => {
      const { clusterName = "", bindings: listed = [] } = binding.spec as BindingSpec;
      const entry = listed.find((each) => each.clusterResourceSetName === name);

      return entry === undefined ? [] : [[clusterName, entry.resources ?? []] as const];
    }),
  );
  const recordedIn = (cluster: string, resource: Resource) =>
    entries.get(cluster)?.find((each) => each.kind === resource.kind && each.name === resource.name);
  const reached = clusters
    .filter((cluster) => near(cluster) && selects(set, cluster))
    .map((cluster) => cluster.metadata.name)
    .sort();
  const incomplete = reached.filter((cluster) =>
    resources.some((resource) => recordedIn(cluster, resource)?.applied !== true),
  );
  const noLonger = [...entries.keys()].filter((cluster) => !reached.includes(cluster));
  // What is missing or not applied in the Clusters reached that a binding names the set for.
  const issues = reached
    .filter((cluster) => entries.has(cluster))
    .flatMap((cluster) => resources.map((resource) => recordedIn(cluster, resource)))
    .flatMap((recorded) =>
      recorded === undefined ? ["A resource missing"] : recorded.applied === true ? [] : ["A resource not applied"],
    );
  const deleting = set.metadata.deletionTimestamp !== undefined;
  const paused =
    set.metadata.annotations?.[PAUSED_ANNOTATION] !== undefined ||
    conditions.some(({ type, status }) => type === "Paused" && status === "True");
  const applied = conditions.find(({ type }) => type === "ResourcesApplied");
  const failure = deprecated?.v1beta1?.conditions?.find(({ type }) => type === "ResourcesApplied")?.reason ?? "";
  const headline = applied?.message ? applied.message.split("\n")[0] : applied?.reason;

  return {
    name,
    namespace,
    clusters: reached.length === 0 ? "0" : `${reached.length - incomplete.length} of ${reached.length}`,
    clustersTooltip: [
      ...(reached.length === 0 ? ["It reaches no Cluster"] : []),
      ...(incomplete.length === 0 ? [] : [`Not every resource applied: ${firstOf(incomplete)}`]),
      ...(noLonger.length === 0
        ? []
        : [`It no longer reaches ${noLonger.length} ${noLonger.length === 1 ? "Cluster" : "Clusters"}`]),
    ],
    notComplete: incomplete.length,
    of: [...new Set([...reached, ...entries.keys()])].sort(),
    resources: String(resources.length),
    strategy,
    activities: [
      ...(deleting ? ["Deleting"] : []),
      ...(paused ? ["Paused"] : []),
      ...(deleting || paused ? [] : ["Idle"]),
    ],
    health: healthOf(deleting, applied, issues),
    // The mark beside the word of the Condition, which a deleting set does not have.
    stale: paused && !deleting,
    status:
      reached.length === 0
        ? "It reaches no Cluster"
        : ((applied?.status === "False" ? LAST_FAILURES[failure] : undefined) ??
          (deleting ? undefined : issues[0]) ??
          headline ??
          "N/A"),
    restsOn: deleting
      ? "ResourcesApplied"
      : applied === undefined
        ? "ResourcesApplied, not written yet"
        : `ResourcesApplied: ${applied.status}`,
    conditions: conditions.map(({ type }) => type),
  };
}

/** What the page must show of each ClusterResourceSet of some objects, in the order of the objects. */
export function expectedClusterResourceSets(objects: readonly KubeObject[]): ExpectedClusterResourceSet[] {
  const ofKind = (kind: string) => objects.filter((object) => object.kind === kind);

  return ofKind("ClusterResourceSet").map((set) =>
    expectedOf(set, ofKind("Cluster"), ofKind("ClusterResourceSetBinding")),
  );
}

const addressOf = ({ namespace, name }: { readonly namespace: string; readonly name: string }) =>
  `${namespace}/${name}`;

/** The addresses of sets, each `<namespace>/<name>`, in the default order of the list, the Namespace column. */
export function inTheDefaultOrder(expected: readonly ExpectedClusterResourceSet[]): string[] {
  return expected.map(addressOf).sort();
}

/** What differs between a row of the list and its expectation, each tone one that its word allows. */
export function setRowProblems(read: ReadClusterResourceSetRow, expected: ExpectedClusterResourceSet): string[] {
  const problems: string[] = [];
  const cells = [
    ["the name", read.name, expected.name],
    ["the Clusters", read.clusters, expected.clusters],
    ["the Resources", read.resources, expected.resources],
    ["the Strategy", read.strategy, expected.strategy],
    ["the Condition", read.health, expected.health],
    ["the Status", read.status, expected.status],
  ] as const;

  for (const [what, shown, wanted] of cells) {
    if (shown !== wanted) {
      problems.push(`${expected.name}: ${what} reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`);
    }
  }
  if (read.stale !== expected.stale) {
    problems.push(`${expected.name}: the Condition is ${read.stale ? "marked" : "not marked"} stale`);
  }
  problems.push(...activityProblems(expected.name, read.activities, expected.activities));
  return problems;
}

/** What differs between the list and the sets expected: a row more or less, the default order, and each cell. */
export function setListProblems(
  rows: readonly ReadClusterResourceSetRow[],
  expected: readonly ExpectedClusterResourceSet[],
): string[] {
  return [
    ...orderProblems(rows.map(addressOf), inTheDefaultOrder(expected)),
    ...expected.flatMap((set) => {
      const row = rows.find((each) => addressOf(each) === addressOf(set));

      return row === undefined ? [] : setRowProblems(row, set);
    }),
  ];
}

/** What differs between the sets that the list keeps, in whatever order, and those that a search or a chip must keep. */
export function keptSetsProblems(rows: readonly string[], expected: readonly ExpectedClusterResourceSet[]): string[] {
  return orderProblems([...rows].sort(), inTheDefaultOrder(expected));
}

/**
 * What is out of the order of the Clusters column in its first sort (P2): a row after one with fewer Clusters not
 * complete. Two rows with as many have no order between them, which the host chooses.
 */
export function clustersSortProblems(
  rows: readonly string[],
  expected: readonly ExpectedClusterResourceSet[],
): string[] {
  const numbers = new Map(expected.map((set) => [addressOf(set), set.notComplete]));

  return rows.flatMap((row, index) => {
    const before = rows[index - 1];
    const [number, last] = [numbers.get(row), before === undefined ? undefined : numbers.get(before)];

    if (number === undefined) return [`${row} is listed and not expected`];
    return last !== undefined && last < number
      ? [`${row}, not complete in ${number}, comes after ${before}, not complete in ${last}`]
      : [];
  });
}

/** The sections of the drawer of the second pull request, in their order (SPEC-0014, "Pull requests"; SPEC-0017, P7). */
export const CLUSTER_RESOURCE_SET_SECTIONS = ["metadata", "status", "conditions", "events"] as const;

/**
 * What differs between the details of a set and what they must say: a section that is missing, more than once, or that
 * the drawer does not have, the health and what it rests on, and its conditions.
 */
export function setDetailsProblems(
  read: ReadClusterResourceSetDetails,
  expected: ExpectedClusterResourceSet,
): string[] {
  const { name, health, restsOn, conditions } = expected;
  const [shown, wanted] = [read.sections.join(", "), CLUSTER_RESOURCE_SET_SECTIONS.join(", ")];
  const says: readonly (readonly [section: string, word: string])[] = [
    ["status", health],
    ["status", restsOn],
    ...conditions.map((type) => ["conditions", type] as const),
  ];

  return [
    ...(shown === wanted ? [] : [`${name}: the sections ${shown}, expected ${wanted}`]),
    ...says
      .filter(([section, word]) => !(read.texts[section] ?? "").includes(word))
      .map(([section, word]) => `${name}: the section ${section} does not say ${JSON.stringify(word)}`),
  ];
}

/**
 * What a text of the page or of the details holds of what no view shows ("Safety"): the message of a deprecated condition,
 * which each object of the session marks, and the hash of an entry of a binding.
 */
export function neverShownProblems(what: string, text: string): string[] {
  return [...new Set(text.match(/never-shown-[a-z-]+|sha256:[0-9a-f]+/g) ?? [])].map(
    (found) => `${what} shows ${found}`,
  );
}

/** The requests that read or write a ConfigMap of the cluster, through the core API, as `secretRequests`. */
export function configMapRequests<T extends RecordedRequest>(requests: readonly T[]): T[] {
  return requests.filter(({ url }) =>
    /\/api\/v1\/(?:namespaces\/[^/]+\/)?configmaps(?:\/|$)/.test(URL.canParse(url) ? new URL(url).pathname : url),
  );
}

/**
 * The requests that the page of the ClusterResourceSets must never send ("Safety"), among those sent while the frame
 * shows it and its details, each kind of them with its lines: one that is not a GET, to any group, one for a Secret, for
 * a ConfigMap or at `v1beta1`, and one for a KubeadmConfig, a template of the kubeadm providers or their definitions.
 */
export function setsRequestProblems(requests: readonly RecordedRequest[]): string[] {
  return (
    [
      ["The frame sent requests other than a GET", writesOfAnyGroup(requests)],
      ["The frame read a Secret", secretRequests(requests)],
      ["The frame read a ConfigMap", configMapRequests(requests)],
      ["The frame asked for a kind of Cluster API at v1beta1", v1beta1Requests(requests)],
      ["The frame asked for a KubeadmConfig", kubeadmConfigRequests(requests)],
      ["The frame asked for a template of the kubeadm providers", kubeadmTemplateRequests(requests)],
    ] as const
  ).flatMap(([what, found]) => (found.length === 0 ? [] : [`${what}:\n${requestLines(found)}`]));
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the ClusterResourceSets expects of its objects and decides from what it reads in the frame of a
// cluster (SPEC-0014, "In Freelens", cases 1 and 2), as pure functions, which their unit test checks with no app. The rows
// and the details are worked out here from the objects themselves, by the rules of P2 and P5 to P8 written a second time,
// with their words by hand and nothing of the views or of the status model: what they show would otherwise prove itself. Each
// check returns what differs, empty when nothing does. Its name does not match `*.tests.ts`, so Vitest does not collect
// it as a session.

import { CAPTURE_TIME } from "../../e2e/scripts/fixtures.mts";
import { kubeadmTemplateRequests } from "./cluster-classes-checks";
import { activityProblems, orderProblems } from "./machines-checks";
import { kubeadmConfigRequests, requestLines, secretRequests, v1beta1Requests } from "./request-checks";
import { writesOfAnyGroup } from "./tree-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type {
  ReadClusterResourceSetDetails,
  ReadClusterResourceSetRow,
  ReadSetCluster,
  ReadSetTables,
} from "./cluster-resource-sets-page";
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

// A resource as the entry of a set in a binding holds it. Of its hash only whether it is there is read (P6).
interface RecordedResource extends Resource {
  readonly applied?: boolean;
  readonly hash?: string;
  readonly lastAppliedTime?: string;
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
    readonly resources?: readonly RecordedResource[];
  }[];
}

/** The line of a resource under the row of a Cluster (P5): its words, its age in seconds where it has one, its tooltip. */
export interface ExpectedResourceLine {
  // `<Kind>/<name>`.
  readonly resource: string;
  readonly words: string;
  readonly age: number | undefined;
  readonly tooltip: string | undefined;
}

/** A row of the table of the Clusters (P5), with what follows from the words of Reached and of Applied. */
export interface ExpectedSetCluster {
  readonly name: string;
  readonly reached: string;
  readonly reachedRemark: string;
  readonly applied: string;
  readonly appliedWhy: string;
  // The age of the last try in seconds, undefined for N/A.
  readonly lastTry: number | undefined;
  readonly lines: readonly ExpectedResourceLine[];
}

/** What the sections of the third pull request must show of a ClusterResourceSet ("The details", 2 to 5; P5 to P8). */
export interface ExpectedSetTables {
  readonly issues: string | undefined;
  readonly lastFailure: string | undefined;
  readonly selector: string;
  readonly strategy: readonly [word: string, sentence: string];
  readonly clusters: readonly ExpectedSetCluster[];
  readonly none: string | undefined;
  readonly notSelected: string | undefined;
  // The line of the tree, which the page and the panel have not.
  readonly inTree?: string;
  readonly resources: readonly { readonly resource: string; readonly appliedTo: string | undefined }[];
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
  readonly tables: ExpectedSetTables;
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

const REACHES_NONE = "It reaches no Cluster";
const NOTHING_REMOVES = "Nothing removes it from the Cluster.";

// The meaning of each word of the strategy (P7).
const STRATEGIES: Readonly<Record<string, string>> = {
  ApplyOnce: "a resource already applied is not applied again when it changes",
  Reconcile: "a resource is applied again when its content changes",
};

/** The lines of the tooltip of the row Strategy, by its word (P7). */
export const STRATEGY_TOOLTIPS: Readonly<Record<string, readonly string[]>> = (() => {
  const fixed =
    "The strategy and the selector of a ClusterResourceSet cannot be changed: another strategy takes another set.";

  return { ApplyOnce: ["An object that was already in the Cluster counts as applied.", fixed], Reconcile: [fixed] };
})();

// The failures that come before the entry of a Cluster, which say why a Cluster reached has none (P5; facts 3, 4).
const BEFORE_THE_ENTRY = ["ClusterMatchFailed", "RetrievingResourceFailed", "WrongSecretType"];

const resourceId = ({ kind, name }: Resource) => `${kind}/${name}`;

// The age of a time of the objects at the moment at which they were applied, in seconds: each is an offset from the
// capture.
function ageAt(time: string | undefined): number | undefined {
  return time === undefined ? undefined : (Date.parse(CAPTURE_TIME) - Date.parse(time)) / 1000;
}

// The line of a resource that the set names, by its entry in the binding, the five cases of the table of P5 but the last.
// Why the set applies nothing to the Cluster, where its objects say it, is the tooltip of a missing one.
function lineOf(
  resource: Resource,
  recorded: RecordedResource | undefined,
  why: string | undefined,
): ExpectedResourceLine {
  const line = { resource: resourceId(resource), age: ageAt(recorded?.lastAppliedTime) };

  if (recorded === undefined) {
    return {
      ...line,
      words: "in no binding of this Cluster",
      tooltip:
        why ??
        "The project skips a resource that it does not find, and applies nothing to a Cluster that it cannot reach.",
    };
  }
  if (recorded.applied === true) return { ...line, words: "applied", tooltip: undefined };
  return {
    ...line,
    words: "not applied, last tried",
    tooltip:
      recorded.hash === undefined
        ? "Its content could not be read as Kubernetes objects. The project says so in the controller logs alone."
        : "The apply failed. A part of its objects may be in the Cluster.",
  };
}

const NOT_REACHED = "The ClusterResourceSet no longer reaches this Cluster, so nothing applies it.";
const WHY_UNKNOWN =
  "The project has recorded nothing for this Cluster yet. If it stays so, the controller logs say why.";

// Why the set records nothing more for a Cluster that it reaches, by the first that holds (P5); undefined when its
// objects do not say it.
function whyNothingRecorded(deleting: boolean, paused: boolean, failure: string): string | undefined {
  if (deleting) return "The ClusterResourceSet is being deleted: it applies nothing more.";
  if (paused) return "The ClusterResourceSet is paused: it applies nothing until it is resumed.";
  return BEFORE_THE_ENTRY.includes(failure) ? LAST_FAILURES[failure] : undefined;
}

// What the sections of a set must show, from what `expectedOf` read of it. The objects of the session hold no Cluster
// that is deleting, gone or not read, and no more than five that are complete, so that none is folded.
function tablesOf({
  set,
  names,
  reached,
  incomplete,
  entries,
  issues,
  why,
  failure,
}: {
  readonly set: KubeObject;
  // The Clusters of the namespace of the set.
  readonly names: readonly string[];
  readonly reached: readonly string[];
  readonly incomplete: readonly string[];
  readonly entries: ReadonlyMap<string, readonly RecordedResource[]>;
  // The Cluster of each resource missing or not applied.
  readonly issues: readonly string[];
  readonly why: string | undefined;
  readonly failure: string;
}): ExpectedSetTables {
  const { clusterSelector, resources = [], strategy = "" } = set.spec as SetSpec;
  const selector = Object.entries(clusterSelector?.matchLabels ?? {}).map(([label, value]) => `${label}=${value}`);
  const recordedIn = (cluster: string, resource: Resource) =>
    entries.get(cluster)?.find((each) => resourceId(each) === resourceId(resource));
  const noLonger = [...entries.keys()].filter((cluster) => !reached.includes(cluster)).sort();
  // Those not complete, those not reached now, then those complete, each group by name (P5).
  const rows = [...incomplete, ...noLonger, ...reached.filter((cluster) => !incomplete.includes(cluster))];
  const others = names.filter((name) => !rows.includes(name)).sort();
  const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

  if (rows.some((name) => !names.includes(name))) throw new Error("A binding of the session names no Cluster of it");
  return {
    issues:
      issues.length === 0
        ? undefined
        : `${counted(issues.length, "resource", "resources")} missing or not applied in ${counted(new Set(issues).size, "Cluster", "Clusters")}`,
    lastFailure: LAST_FAILURES[failure],
    selector: selector.length === 0 ? "None: it selects no Cluster" : selector.join(", "),
    strategy: [strategy, STRATEGIES[strategy] ?? ""],
    clusters: rows.map((name) => {
      const entry = entries.get(name);
      const times = (entry ?? []).flatMap(({ lastAppliedTime }) => ageAt(lastAppliedTime) ?? []);
      const left = (entry ?? []).filter((each) => !resources.some((one) => resourceId(one) === resourceId(each)));

      return {
        name,
        reached: reached.includes(name) ? "Selected" : "No longer selected",
        reachedRemark: reached.includes(name) ? "" : `Its binding keeps what was applied. ${NOTHING_REMOVES}`,
        applied:
          entry === undefined
            ? "Nothing recorded"
            : `${resources.filter((resource) => recordedIn(name, resource)?.applied === true).length} of ${resources.length}`,
        appliedWhy: entry === undefined ? (why ?? WHY_UNKNOWN) : "",
        lastTry: times.length === 0 ? undefined : Math.min(...times),
        lines: [
          // Of a Cluster with nothing recorded the words of Applied say it, with why, and no line repeats it.
          ...(entry === undefined
            ? []
            : resources.map((resource) =>
                lineOf(resource, recordedIn(name, resource), reached.includes(name) ? why : NOT_REACHED),
              )),
          ...left.map((resource) => ({
            resource: resourceId(resource),
            words: "no longer named by the set",
            age: undefined,
            tooltip: NOTHING_REMOVES,
          })),
        ],
      };
    }),
    none: rows.length === 0 ? REACHES_NONE : undefined,
    notSelected: others.length === 0 ? undefined : `Not selected in this namespace: ${firstOf(others)}`,
    resources: resources.map((resource) => ({
      resource: resourceId(resource),
      appliedTo:
        reached.length === 0
          ? undefined
          : `applied to ${reached.filter((name) => recordedIn(name, resource)?.applied === true).length} of ${counted(reached.length, "Cluster", "Clusters")}`,
    })),
  };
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
    entries.get(cluster)?.find((each) => resourceId(each) === resourceId(resource));
  const reached = clusters
    .filter((cluster) => near(cluster) && selects(set, cluster))
    .map((cluster) => cluster.metadata.name)
    .sort();
  const incomplete = reached.filter((cluster) =>
    resources.some((resource) => recordedIn(cluster, resource)?.applied !== true),
  );
  const noLonger = [...entries.keys()].filter((cluster) => !reached.includes(cluster));
  // What is missing or not applied in the Clusters reached that a binding names the set for, each with its Cluster.
  const found = reached
    .filter((cluster) => entries.has(cluster))
    .flatMap((cluster) => resources.map((resource) => ({ cluster, recorded: recordedIn(cluster, resource) })))
    .filter(({ recorded }) => recorded?.applied !== true);
  const issues = found.map(({ recorded }) =>
    recorded === undefined ? "A resource missing" : "A resource not applied",
  );
  const deleting = set.metadata.deletionTimestamp !== undefined;
  const paused =
    set.metadata.annotations?.[PAUSED_ANNOTATION] !== undefined ||
    conditions.some(({ type, status }) => type === "Paused" && status === "True");
  const applied = conditions.find(({ type }) => type === "ResourcesApplied");
  const last = deprecated?.v1beta1?.conditions?.find(({ type }) => type === "ResourcesApplied");
  const failure = (last?.status === "False" ? last.reason : undefined) ?? "";
  const headline = applied?.message ? applied.message.split("\n")[0] : applied?.reason;

  return {
    name,
    namespace,
    clusters: reached.length === 0 ? "0" : `${reached.length - incomplete.length} of ${reached.length}`,
    clustersTooltip: [
      ...(reached.length === 0 ? [REACHES_NONE] : []),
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
        ? REACHES_NONE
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
    tables: tablesOf({
      set,
      names: clusters.filter(near).map((cluster) => cluster.metadata.name),
      reached,
      incomplete,
      entries,
      issues: found.map(({ cluster }) => cluster),
      why: whyNothingRecorded(deleting, paused, failure),
      failure,
    }),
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

/** The sections of the drawer, in their order (SPEC-0014, "The details of a ClusterResourceSet"; SPEC-0017, P7). */
export const CLUSTER_RESOURCE_SET_SECTIONS = [
  "metadata",
  "status",
  "selection",
  "clusters",
  "resources",
  "conditions",
  "events",
] as const;

/** Those of the panel in the details of the host, which has the metadata and the events of the host. */
export const CLUSTER_RESOURCE_SET_PANEL_SECTIONS = CLUSTER_RESOURCE_SET_SECTIONS.filter(
  (section) => section !== "metadata" && section !== "events",
);

/** Those of its node in the tree with the shared test ids: its metadata and its place are those of every node. */
export const CLUSTER_RESOURCE_SET_NODE_SECTIONS = CLUSTER_RESOURCE_SET_SECTIONS.filter(
  (section) => section !== "metadata",
);

/**
 * What differs between the details of a set and what they must say: a section that is missing, more than once, or that
 * the view does not have, the health and what it rests on, and its conditions. `sections` are those of the view, the
 * drawer without them.
 */
export function setDetailsProblems(
  read: ReadClusterResourceSetDetails,
  expected: ExpectedClusterResourceSet,
  sections: readonly string[] = CLUSTER_RESOURCE_SET_SECTIONS,
): string[] {
  const { name, health, restsOn, conditions } = expected;
  const [shown, wanted] = [read.sections.join(", "), sections.join(", ")];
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
 * What the node of a set in the tree of a Cluster must show ("The details of a ClusterResourceSet"): the row of that
 * Cluster alone, with no count of the others and no line of those not selected, and the line that says so.
 */
export function inTheTreeOf(expected: ExpectedClusterResourceSet, cluster: string): ExpectedClusterResourceSet {
  const clusters = expected.tables.clusters.filter((row) => row.name === cluster);

  if (clusters.length !== 1) throw new Error(`The set ${expected.name} is not of the Cluster ${cluster}`);
  return {
    ...expected,
    tables: {
      ...expected.tables,
      clusters,
      notSelected: undefined,
      inTree: "counted in this tree alone: the page Cluster Resource Sets shows every Cluster",
      resources: expected.tables.resources.map(({ resource }) => ({ resource, appliedTo: undefined })),
    },
  };
}

/** The words of the door of the section Add-ons of a Cluster, for a number of its sets (P3). */
export function addOnsDoorWords(count: number): string {
  return `${count} ${count === 1 ? "ClusterResourceSet" : "ClusterResourceSets"}`;
}

// The seconds of an age as the host writes one, its units joined with or without a space; undefined for another text.
function secondsOf(age: string): number | undefined {
  const units: Readonly<Record<string, number>> = { s: 1, m: 60, h: 3600, d: 86400 };
  const parts = [...age.matchAll(/(\d+)([smhd])/g)];

  if (parts.length === 0 || age.replace(/\d+[smhd]/g, "").trim() !== "") return undefined;
  return parts.reduce((sum, [, count, unit]) => sum + Number(count) * units[unit], 0);
}

// Whether an age is that of a time: `age` seconds old when the objects were applied, `since` seconds before the read, with
// the minute that the host leaves out of its words and the seconds of the read itself.
function isAge(shown: string, age: number, since: number): boolean {
  const seconds = secondsOf(shown);

  return seconds !== undefined && seconds >= age - 60 && seconds <= age + since + 60;
}

// A text without its spaces: what a cell holds stands in blocks, whose text the frame joins with none.
const joined = (text: string) => text.replace(/\s+/g, "");

// What differs in the lines of the resources under the row of a Cluster (P5), each with its age where it has one.
function linesProblems(
  where: string,
  read: ReadSetCluster["lines"],
  expected: readonly ExpectedResourceLine[],
  since: number,
): string[] {
  const [shown, wanted] = [read, expected].map((lines) => lines.map(({ resource }) => resource).join(", "));

  if (shown !== wanted) return [`${where}: the resources are ${shown || "none"}, expected ${wanted || "none"}`];
  return expected.flatMap(({ resource, words, age }, index) => {
    const { text } = read[index];
    // `<Kind> <name>`, what stands between it and the words, then the words.
    const said = joined(text)
      .replace(joined(resource.replace("/", " ")), "")
      .replace(/^[:,]/, "");
    const rest = said.startsWith(joined(words)) ? said.slice(joined(words).length) : undefined;
    const holds = rest !== undefined && (age === undefined ? rest === "" : isAge(rest, age, since));

    return holds
      ? []
      : [
          `${where}: the line of ${resource} says ${JSON.stringify(text)}, expected ${JSON.stringify(words)}${age === undefined ? "" : ` and an age of ${age} s and up to ${Math.round(since)} s more`}`,
        ];
  });
}

/**
 * What differs between the sections Status, Selection, Clusters and Resources of a view of a set and what they must show
 * (P5 to P8), read `since` seconds after its objects were applied.
 */
export function setTablesProblems(read: ReadSetTables, expected: ExpectedClusterResourceSet, since: number): string[] {
  const { name, tables } = expected;
  const [shown, wanted] = [read.clusters, tables.clusters].map((rows) => rows.map((row) => row.name).join(", "));
  const texts = [
    ["the issues", read.issues, tables.issues],
    ["the selector", read.selector, tables.selector],
    ["the words for no Cluster", read.none, tables.none],
    ["the Clusters not selected", read.notSelected, tables.notSelected],
    ["the button of the complete Clusters", read.folded, undefined],
    ["the line of the tree", read.inTree, tables.inTree],
    ["the kinds not read", read.unread, undefined],
    [
      "the Resources",
      read.resources.map(({ resource, text }) => `${resource} ${joined(text)}`).join("; "),
      tables.resources
        .map(({ resource, appliedTo = "" }) => `${resource} ${joined(`${resource.replace("/", " ")}${appliedTo}`)}`)
        .join("; "),
    ],
  ] as const;
  const problems = texts
    .filter(([, one, other]) => (one ?? undefined) !== other)
    .map(([what, one, other]) => `${name}: ${what}: ${JSON.stringify(one)}, expected ${JSON.stringify(other ?? null)}`);

  // The row Last failure (P6): its words, how long ago, and where the error is.
  const lastFailure = joined(read.lastFailure ?? "");
  const says = [tables.lastFailure ?? "", "reported", "The controller logs hold the error."].map(joined);

  if (
    tables.lastFailure === undefined ? read.lastFailure !== null : !says.every((each) => lastFailure.includes(each))
  ) {
    problems.push(
      `${name}: the last failure: ${JSON.stringify(read.lastFailure)}, expected ${JSON.stringify(tables.lastFailure ?? null)}`,
    );
  }

  const [word, sentence] = tables.strategy;

  if (!(read.strategy ?? "").startsWith(word) || !(read.strategy ?? "").includes(sentence)) {
    problems.push(
      `${name}: the strategy: ${JSON.stringify(read.strategy)}, expected ${JSON.stringify(tables.strategy)}`,
    );
  }
  if (shown !== wanted) {
    return [...problems, `${name}: the Clusters are ${shown || "none"}, expected ${wanted || "none"}, in this order`];
  }
  tables.clusters.forEach((row, index) => {
    const { reached, applied, lastTry, lines } = read.clusters[index];
    const where = `${name} on ${row.name}`;
    const cells = [
      ["Reached", reached, `${row.reached} ${row.reachedRemark}`],
      ["Applied", applied, `${row.applied} ${row.appliedWhy}`],
    ] as const;

    for (const [column, one, other] of cells) {
      if (joined(one) !== joined(other)) {
        problems.push(`${where}: ${column} says ${JSON.stringify(one)}, expected ${JSON.stringify(other.trim())}`);
      }
    }
    if (row.lastTry === undefined ? lastTry !== "N/A" : !isAge(lastTry, row.lastTry, since)) {
      problems.push(
        `${where}: Last try says ${JSON.stringify(lastTry)}, expected ${row.lastTry === undefined ? '"N/A"' : `an age of ${row.lastTry} s and up to ${Math.round(since)} s more`}`,
      );
    }
    problems.push(...linesProblems(where, lines, row.lines, since));
  });
  return problems;
}

/**
 * What a text of the page or of the details holds of what no view shows ("Safety"): the message of a deprecated condition,
 * which each object of the session marks, a text of a kubeadm configuration or of its errors, which `bootstrap-content`
 * marks, and the hash of an entry of a binding.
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
 * The requests that the views of the ClusterResourceSets must never send ("Safety"), each kind of them with its lines:
 * among all those of the session, one that is not a GET, to any group, one for a Secret, for a ConfigMap or at `v1beta1`;
 * and among those sent while the frame shows the page or a set in the details of the host, `shown`, one for a
 * KubeadmConfig, a template of the kubeadm providers or their definitions, which the tree of a Cluster reads.
 */
export function setsRequestProblems(
  requests: readonly RecordedRequest[],
  shown: readonly RecordedRequest[] = requests,
): string[] {
  return (
    [
      ["The frame sent requests other than a GET", writesOfAnyGroup(requests)],
      ["The frame read a Secret", secretRequests(requests)],
      ["The frame read a ConfigMap", configMapRequests(requests)],
      ["The frame asked for a kind of Cluster API at v1beta1", v1beta1Requests(requests)],
      ["The frame asked for a KubeadmConfig", kubeadmConfigRequests(shown)],
      ["The frame asked for a template of the kubeadm providers", kubeadmTemplateRequests(shown)],
    ] as const
  ).flatMap(([what, found]) => (found.length === 0 ? [] : [`${what}:\n${requestLines(found)}`]));
}

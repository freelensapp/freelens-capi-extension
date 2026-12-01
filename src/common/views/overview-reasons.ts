/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// "Why", what is wrong, by reason, the part of the overview under its numbers (SPEC-0006, P8): the objects that need a
// look (P5), the Clusters among them, grouped by their kind, the group of P4 of their health and what that health rests
// on, in the words of the project, each group with the number of its objects and of the Clusters that hold them, worst
// first. It reads the results of the model, as the numbers do, and adds no rule of status (SPEC-0003, "How a view uses
// it"): the overview counts objects, and a reason that many objects share is one row, never one for each message,
// which names its object (R2.89 to R2.93).
//
// What it reads of an object: its kind, its name and its namespace, the Cluster that holds it, and either its result
// of the model with whether it is paused by its own annotation, or why the overview cannot read it, in the words of
// SPEC-0004, P18, which the caller gives. An object whose result still waits for an input is in no group until it
// comes, and the part shows the spinner meanwhile (P4, P12). The groups of P4 and the rule of P5 for one object are
// written here, in their smallest form, until the module of the numbers of the overview holds them.

import { headlineOf } from "./cluster-cells";
import { noteWords } from "./cluster-details";

import type { Activity, FreshnessMark, Issue, ObjectStatus, WeightedCondition } from "../status/index";

// The groups of P4

// The groups of the numbers of P4, from healthy to failing, as the cards of the host order their statuses (H3): the
// words of each, its id for the address, the variable of the token of its mark, `transparent` for the group with no
// health (SPEC-0003, P31), and the tone of the card.
export const OVERVIEW_GROUPS = [
  { words: "Healthy", token: "var(--colorOk)", tone: "healthy" },
  { words: "Healthy, stale", token: "var(--colorVague)", tone: "neutral" },
  { words: "With no health", token: "transparent", tone: "neutral" },
  { words: "Not found", token: "var(--colorVague)", tone: "neutral" },
  { words: "Not read", token: "var(--colorVague)", tone: "neutral" },
  { words: "Unknown", token: "var(--colorVague)", tone: "neutral" },
  { words: "Degraded, in progress", token: "var(--colorInfo)", tone: "neutral" },
  { words: "Unhealthy, in progress", token: "var(--colorInfo)", tone: "neutral" },
  { words: "Degraded", token: "var(--colorWarning)", tone: "neutral" },
  { words: "With no health, past its threshold", token: "var(--colorWarning)", tone: "neutral" },
  { words: "Degraded, past its threshold", token: "var(--colorWarning)", tone: "neutral" },
  { words: "Unhealthy, past its threshold", token: "var(--colorWarning)", tone: "failing" },
  { words: "Unhealthy", token: "var(--colorError)", tone: "failing" },
] as const;

export type OverviewGroup = (typeof OVERVIEW_GROUPS)[number];
export type GroupWords = OverviewGroup["words"];

// The id of a group in the address: its words in lower case, the commas dropped and the spaces made hyphens, as
// `unhealthy-in-progress` (P4).
export function groupId(words: GroupWords): string {
  return words.toLowerCase().replaceAll(",", "").replaceAll(" ", "-");
}

function groupNamed(words: GroupWords): OverviewGroup {
  return OVERVIEW_GROUPS.find((group) => group.words === words) as OverviewGroup;
}

// The Deleting of an object that has no health, in the tone of a warning: past its 15 minutes, or Blocked (SPEC-0003,
// D2, P31).
function stuckDeletion(status: ObjectStatus): Activity | undefined {
  return status.activities.state === "read"
    ? status.activities.activities.find((activity) => activity.name === "Deleting" && activity.tone === "warning")
    : undefined;
}

// The group of P4 of an object that the model evaluated: its health and the tone of its mark.
export function groupOfStatus(status: ObjectStatus): GroupWords {
  const { health, tone, freshness } = status;

  switch (health.health) {
    case "none":
      return stuckDeletion(status) === undefined ? "With no health" : "With no health, past its threshold";
    case "Healthy":
      return freshness.length > 0 ? "Healthy, stale" : "Healthy";
    case "Unknown":
      return "Unknown";
    case "Degraded":
      return tone.tone === "progress"
        ? "Degraded, in progress"
        : tone.tone === "warning"
          ? "Degraded, past its threshold"
          : "Degraded";
    case "Unhealthy":
      return tone.tone === "progress"
        ? "Unhealthy, in progress"
        : tone.tone === "warning"
          ? "Unhealthy, past its threshold"
          : "Unhealthy";
  }
}

// The objects

// An object of the overview as "Why" reads it.
export interface ReasonObject {
  readonly kind: string;
  readonly name: string;
  readonly namespace: string;
  // The Cluster that holds it, `<namespace>/<name>`, or the Cluster itself.
  readonly cluster: string;
  readonly read: // Its result waits for an input.
    | { readonly state: "pending" }
    | { readonly state: "read"; readonly status: ObjectStatus; readonly pausedByAnnotation: boolean }
    // A reference that the overview cannot read, or whose object it does not find, with the reason in the words of
    // SPEC-0004, P18.
    | { readonly state: "not read" | "not found"; readonly reason: string };
}

// Whether an object needs a look (P5): its health is Unhealthy, Degraded or Unknown; its health has a mark of
// freshness other than Paused; it is paused by its own annotation; it has no health and its Deleting is past its
// threshold, or Blocked; or the overview cannot read it, or does not find it. The other activities are no reason: the
// overview shows them apart (P9).
export function needsLook(object: ReasonObject): boolean {
  const { read } = object;

  if (read.state === "pending") return false;
  if (read.state !== "read") return true;

  const { health, freshness } = read.status;

  if (health.health === "Unhealthy" || health.health === "Degraded" || health.health === "Unknown") return true;
  if (freshness.some((mark) => mark.cause !== "Paused")) return true;
  if (read.pausedByAnnotation) return true;
  return health.health === "none" && stuckDeletion(read.status) !== undefined;
}

// What a health rests on

// What the health of an object rests on: its words and its parts for the address, which its group shares, and the
// condition whose message gives the object its headline in the tooltip, when it rests on one.
interface RestsOn {
  readonly words: string;
  readonly parts: readonly string[];
  readonly condition: WeightedCondition | undefined;
}

function wordsRestsOn(words: string): RestsOn {
  return { words, parts: [words], condition: undefined };
}

// A condition, its type, its status and its reason as the project writes them, as `Ready False NodeNotReady`; one that
// is not written, `Ready not written`.
function conditionRestsOn(
  type: string,
  condition: WeightedCondition | undefined,
  prefix: readonly string[] = [],
): RestsOn {
  if (condition === undefined) return { words: `${type} not written`, parts: [...prefix, type, "", ""], condition };

  const written = [type, condition.status ?? "", condition.reason ?? ""];
  const words = written.filter((part) => part !== "").join(" ");

  return {
    words: prefix.length === 0 ? words : `${prefix.join(" ")} with ${words}`,
    parts: [...prefix, ...written],
    condition,
  };
}

// The issue that makes a health Degraded while the condition that sums the object up is `True`, the first that the
// model gives (SPEC-0003, "The rule every kind follows", point 3): a condition, as the `TenantControlPlaneCreated`
// `False` `Pending` of a KamajiControlPlane whose version a webhook refused (SPEC-0028, P1); a Machine of a MachinePool,
// or a target of a MachineHealthCheck, with its condition, its name left out, since it names one object; a MachinePool
// of a Cluster by its health; a resource of a ClusterResourceSet by its state.
function issueRestsOn(issue: Issue): RestsOn {
  switch (issue.form) {
    case "condition":
      return conditionRestsOn(issue.type, issue.condition);
    case "machine":
      return conditionRestsOn(issue.condition.type, issue.condition, ["Machine"]);
    case "machine-pool":
      return { words: `A MachinePool ${issue.health}`, parts: ["MachinePool", issue.health], condition: undefined };
    case "resource":
      return { words: `A resource ${issue.state}`, parts: ["resource", issue.state], condition: undefined };
  }
}

// The causes of the marks of freshness of a health with nothing else to look at, as `Older generation`, each once.
function freshnessRestsOn(marks: readonly FreshnessMark[], pausedByAnnotation: boolean): RestsOn {
  const causes = [...new Set(marks.map((mark) => mark.cause))];

  return wordsRestsOn((causes.length === 0 && pausedByAnnotation ? ["Paused"] : causes).join(", "));
}

// A deletion that is stuck: its activity and its state, Blocked or past its threshold, with the condition that it
// comes from when the model names one (SPEC-0003, "Activity").
function deletionRestsOn(deleting: Activity): RestsOn {
  const state = deleting.state === "Blocked" ? "Blocked" : "past its threshold";
  const { condition } = deleting;
  const from = condition === undefined ? [] : [condition.type, condition.status ?? "", condition.reason ?? ""];
  const written = from.filter((part) => part !== "");

  return {
    words: `Deleting ${state}${written.length === 0 ? "" : `, from ${written.join(" ")}`}`,
    parts: ["Deleting", state, ...from],
    condition,
  };
}

// The words of SPEC-0005, P10 without their numbers, for a kind that no condition sums up.
const BASIS_WORDS = {
  replicas: "Machines available of the replicas",
  targets: "Targets healthy of those expected",
  address: "The address of the claim",
  none: "No condition sums it up",
} as const;

function restsOnOf(status: ObjectStatus, pausedByAnnotation: boolean): RestsOn {
  const { health, notes } = status;

  if (health.health === "none") {
    const deleting = stuckDeletion(status);

    return deleting === undefined ? freshnessRestsOn(status.freshness, pausedByAnnotation) : deletionRestsOn(deleting);
  }
  if (health.health === "Healthy") return freshnessRestsOn(status.freshness, pausedByAnnotation);

  const [issue] = health.issues;

  if (health.health === "Degraded" && issue !== undefined) return issueRestsOn(issue);

  const basis = health.restsOn;

  switch (basis.form) {
    case "condition":
      return conditionRestsOn(basis.type, basis.condition);
    case "bindings":
      return conditionRestsOn("ResourcesApplied", basis.condition);
    case "replicas": {
      // A MachinePool with no Machine and with replicas: the note of the model, as its node of the tree says it.
      const machineless = notes.find((note) => note.code === "no-machine");

      return wordsRestsOn((machineless === undefined ? undefined : noteWords(machineless)) ?? BASIS_WORDS.replicas);
    }
    case "targets":
    case "address":
    case "none":
      return wordsRestsOn(BASIS_WORDS[basis.form]);
  }
}

// The headline of the message of a condition, else its reason (SPEC-0004, P11).
function headlineText(condition: WeightedCondition | undefined): string | undefined {
  if (condition === undefined) return undefined;

  const headline = condition.parsedMessage.state === "read" ? headlineOf(condition.parsedMessage) : condition.message;

  if (headline !== undefined && headline !== "") return headline;
  return condition.reason === undefined || condition.reason === "" ? undefined : condition.reason;
}

// The groups

// The objects of a group that its tooltip names, twenty at most, then how many more (P8, P12).
export const TOOLTIP_OBJECTS = 20;

// The groups that the part shows at first, then a button that shows every group (P8, P12).
export const FIRST_REASONS = 8;

export interface ReasonTooltipObject {
  // `<namespace>/<name>`
  readonly name: string;
  readonly headline: string | undefined;
}

export interface ReasonGroup {
  // The id of the group in the address, the value of `reason:` of `show` (P2).
  readonly id: string;
  readonly kind: string;
  readonly group: OverviewGroup;
  // What the health of its objects rests on.
  readonly restsOn: string;
  readonly objects: number;
  // The Clusters that hold its objects, `<namespace>/<name>`, sorted, for the filter of the list (P7).
  readonly clusters: readonly string[];
  readonly tooltip: { readonly objects: readonly ReasonTooltipObject[]; readonly more: number };
}

export interface Reasons {
  // An object of the overview waits for an input: the part shows the spinner of the host (P4, P12).
  readonly pending: boolean;
  // Every group, worst first.
  readonly groups: readonly ReasonGroup[];
}

// The id of a group: its kind, the id of its group of P4 and what it rests on, each part encoded as a component of an
// address and the parts joined by a semicolon, which the encoding of a part never holds (P8).
export function reasonId(kind: string, group: GroupWords, parts: readonly string[]): string {
  return [kind, groupId(group), ...parts].map((part) => encodeURIComponent(part)).join(";");
}

// An id read back: its kind, the id of its group of P4 and the parts of what it rests on; undefined for a value of
// another form.
export function parseReasonId(
  id: string,
): { readonly kind: string; readonly group: string; readonly parts: readonly string[] } | undefined {
  const parts = id.split(";");

  if (parts.length < 3) return undefined;
  try {
    const [kind, group, ...rest] = parts.map((part) => decodeURIComponent(part));

    if (kind === "" || !OVERVIEW_GROUPS.some((each) => groupId(each.words) === group)) return undefined;
    return { kind, group, parts: rest };
  } catch {
    return undefined;
  }
}

// The rank of the tone of a group, worst first: the tokens in the order in which the groups of P4 meet them from the
// last, Unhealthy, then the warnings, then the groups in progress, the vague ones, the group with no health, and
// Healthy.
const TONE_RANK = [...new Set([...OVERVIEW_GROUPS].reverse().map((group) => group.token))];

function compareGroups(left: ReasonGroup, right: ReasonGroup): number {
  return (
    TONE_RANK.indexOf(left.group.token) - TONE_RANK.indexOf(right.group.token) ||
    right.objects - left.objects ||
    (left.kind < right.kind ? -1 : left.kind > right.kind ? 1 : 0) ||
    (left.restsOn < right.restsOn ? -1 : left.restsOn > right.restsOn ? 1 : 0) ||
    (left.group.words < right.group.words ? -1 : left.group.words > right.group.words ? 1 : 0)
  );
}

interface Building {
  readonly kind: string;
  readonly group: OverviewGroup;
  readonly restsOn: RestsOn;
  readonly members: ReasonTooltipObject[];
  readonly clusters: Set<string>;
}

// The groups of "Why", from the objects of the overview, once for each change of their results (P12): each object that
// needs a look in one group, by its kind, its group of P4 and what its health rests on, never by its message.
export function reasonsOf(objects: readonly ReasonObject[]): Reasons {
  const building = new Map<string, Building>();
  let pending = false;

  for (const object of objects) {
    const { read } = object;

    if (read.state === "pending") {
      pending = true;
      continue;
    }
    if (!needsLook(object)) continue;

    const words: GroupWords =
      read.state === "read" ? groupOfStatus(read.status) : read.state === "not read" ? "Not read" : "Not found";
    const restsOn = read.state === "read" ? restsOnOf(read.status, read.pausedByAnnotation) : wordsRestsOn(read.reason);
    const id = reasonId(object.kind, words, restsOn.parts);
    const entry = building.get(id) ?? {
      kind: object.kind,
      group: groupNamed(words),
      restsOn,
      members: [],
      clusters: new Set<string>(),
    };

    entry.members.push({
      name: `${object.namespace}/${object.name}`,
      headline: headlineText(restsOn.condition),
    });
    entry.clusters.add(object.cluster);
    building.set(id, entry);
  }

  const groups = [...building].map(([id, entry]): ReasonGroup => {
    const members = [...entry.members].sort((left, right) =>
      left.name < right.name ? -1 : left.name > right.name ? 1 : 0,
    );

    return {
      id,
      kind: entry.kind,
      group: entry.group,
      restsOn: entry.restsOn.words,
      objects: members.length,
      clusters: [...entry.clusters].sort(),
      tooltip: { objects: members.slice(0, TOOLTIP_OBJECTS), more: Math.max(0, members.length - TOOLTIP_OBJECTS) },
    };
  });

  return { pending, groups: groups.sort(compareGroups) };
}

// The groups that the part shows: eight at first, then every group in its place once the user asked for all (P8).
export function shownReasons(
  reasons: Reasons,
  all: boolean,
): { readonly shown: readonly ReasonGroup[]; readonly more: number } {
  const shown = all ? reasons.groups : reasons.groups.slice(0, FIRST_REASONS);

  return { shown, more: reasons.groups.length - shown.length };
}

// The group that a value of `reason:` names, read back from its id; undefined when no group of the part has it.
export function reasonNamed(reasons: Reasons, id: string): ReasonGroup | undefined {
  return reasons.groups.find((group) => group.id === id);
}

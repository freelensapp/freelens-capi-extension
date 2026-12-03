/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The filter of the list of the overview (SPEC-0006, P7): the value of `show` (P2) chooses the Clusters that the list
// shows, and each value has a button over the list, a toggle, with the number of the Clusters that it keeps:
//
// - empty, the Clusters that need a look (P5), "Need a look", first, pressed at first;
// - `health:<word>`, those whose health is that word, the buttons in the order Unhealthy, Degraded, Unknown, Healthy;
//   the word is matched whole, never as the search of the host matches it, which keeps an Unhealthy Cluster for
//   "Healthy" (H10);
// - `stale`, those whose health has a mark of freshness, Paused among them (SPEC-0003, "Freshness");
// - `changing`, those with an activity other than Idle and Unknown, which the model never lists among the activities
//   that hold (SPEC-0003, "The closed sets");
// - `all`, every Cluster of the namespaces read, "Every Cluster", last;
// - `holds:<kind>`, those that hold an object of that kind that needs a look, and for `Cluster` those that need a look
//   themselves; `reason:<group>`, those that hold an object of that group of "Why" (P8); `provider:<label>`, those that
//   the provider serves (P10): a card, a group or a provider sets them, and the button of its own shows while it holds.
//
// A value that names no list keeps the Clusters that need a look (P2, P15). The list shows no row until the first pass
// of the evaluation of the Machines has ended, whatever the value of `show`, since its first value rests on the results
// of the Machines (P5, P12). A count that rests on the results of the model waits for the same event, the spinner of the
// host in its place, and then counts the Clusters that the list shows for its value: those that it keeps, a Cluster
// that waits for an input left out of both until it comes, so that no row is drawn while a count waits, and a count
// opens the list that it counts (P7). `all`, which keeps every Cluster read, and `provider:`, which rests on the
// references of the Clusters and of their Machines and on the definitions, rest on no result and are numbers at once.
// The function reads what the other parts computed of each Cluster, and adds no rule of status.

import { SHOW_HEALTHS } from "./overview-address";
import { groupId, OVERVIEW_GROUPS } from "./overview-counts";
import { reasonNamed } from "./overview-reasons";

import type { ObjectStatus } from "../status/index";
import type { Show, ShowKind } from "./overview-address";
import type { Reasons } from "./overview-reasons";

// What the filter reads of a Cluster, computed by the other parts of the overview from the results of the model.
export interface FilterCluster {
  // `<namespace>/<name>`.
  readonly id: string;
  // The result of the model for the Cluster; undefined while it waits for an input.
  readonly status: ObjectStatus | undefined;
  // Whether it needs a look, it or an object of it that the overview reads (P5); undefined while a result that it
  // rests on waits, the results of its Machines before the first pass of P12 among them.
  readonly needsLook: boolean | undefined;
  // The kinds of the numbers of P4 of which it holds an object that needs a look, `Cluster` when it needs a look
  // itself; undefined while it waits as `needsLook` does.
  readonly holds: readonly ShowKind[] | undefined;
  // The ids of the groups of "Why" that hold an object of it (P8); undefined while it waits as `needsLook` does, since
  // the groups rest on the results of its objects.
  readonly reasons: readonly string[] | undefined;
  // The labels of the providers that serve it (P10), from the references of the Cluster and of its Machines and from
  // the definitions, which no result of the model gives: known while the Cluster waits.
  readonly providers: readonly string[];
}

function isChanging(status: ObjectStatus): boolean {
  return status.activities.state === "read" && status.activities.activities.length > 0;
}

// Whether a value of `show` keeps a Cluster; undefined while what it reads of the Cluster waits for an input.
export function keeps(show: Show, cluster: FilterCluster): boolean | undefined {
  switch (show.show) {
    case "all":
      return true;
    case "look":
    case "invalid":
      return cluster.needsLook;
    case "holds":
      return cluster.holds?.includes(show.kind);
    case "health":
      return cluster.status === undefined ? undefined : cluster.status.health.health === show.health;
    case "stale":
      return cluster.status === undefined ? undefined : cluster.status.freshness.length > 0;
    case "changing":
      return cluster.status === undefined ? undefined : isChanging(cluster.status);
    case "reason":
      return cluster.reasons?.includes(showReasonId(show));
    case "provider":
      return cluster.providers.includes(show.provider);
  }
}

// The id of the group of "Why" that a value of `show` names, as `reasonId` of "Why" writes it: each part encoded as a
// component of an address, the parts joined by a semicolon (P8).
function showReasonId(show: Show & { readonly show: "reason" }): string {
  return [show.reason.kind, show.reason.group, ...show.reason.restsOn].map(encodeURIComponent).join(";");
}

// Whether a value rests on the results of the model: every value but `all` and `provider:`.
function restsOnResults(show: Show): boolean {
  return show.show !== "all" && show.show !== "provider";
}

// The number of the Clusters that a value keeps, the rows that the list shows for it: undefined, the spinner, until the
// first pass of the evaluation of the Machines has ended, for a value that rests on the results of the model; then the
// Clusters that it keeps, one that waits for an input left out as the list leaves it out (P7, P12).
export function countOf(show: Show, clusters: readonly FilterCluster[], firstPassEnded: boolean): number | undefined {
  if (!firstPassEnded && restsOnResults(show)) return undefined;
  return clusters.filter((cluster) => keeps(show, cluster) === true).length;
}

// The rows of the list: none, the spinner of the host in their place, until the first pass of the evaluation of the
// Machines has ended, whatever the value of `show` (P12); then the Clusters that the value keeps, in the order given, a
// Cluster that waits for an input left out until it comes.
export function filteredClusters(
  show: Show,
  clusters: readonly FilterCluster[],
  firstPassEnded: boolean,
): { readonly state: "pending" } | { readonly state: "shown"; readonly ids: readonly string[] } {
  if (!firstPassEnded) return { state: "pending" };
  return { state: "shown", ids: clusters.filter((cluster) => keeps(show, cluster) === true).map(({ id }) => id) };
}

// A button of the filter: the value that it writes, its words, its count, and whether it is pressed, `aria-pressed`.
export interface FilterButton {
  readonly show: Show;
  readonly words: string;
  readonly count: number | undefined;
  readonly pressed: boolean;
}

// The words of the kinds of the numbers, in the button of a value that a card sets.
const KIND_WORDS: Readonly<Record<ShowKind, string>> = {
  Cluster: "That need a look themselves",
  ControlPlane: "With control planes that need a look",
  MachineDeployment: "With MachineDeployments that need a look",
  MachinePool: "With MachinePools that need a look",
  Machine: "With Machines that need a look",
  ClusterClass: "With ClusterClasses that need a look",
};

// The words of the button of a value that a card, a group or a provider sets, which say what it keeps: for a group of
// "Why", "With", its kind, the words of its group of P4 and what it rests on, as "Why" says them, as "With Machine
// objects Unknown: Ready not written"; for a group that "Why" does not hold, as one that the address alone names, the
// words of its group of P4 and the parts of what it rests on that are not empty; for a provider, "Served by" and its
// label, the words of its row.
function ownWords(show: Show, reasons: Reasons | undefined): string | undefined {
  switch (show.show) {
    case "holds":
      return KIND_WORDS[show.kind];
    case "reason": {
      const group = reasons === undefined ? undefined : reasonNamed(reasons, showReasonId(show));

      if (group !== undefined) return `With ${group.kind} objects ${group.group.words}: ${group.restsOn}`;

      const words = OVERVIEW_GROUPS.find((each) => groupId(each.words) === show.reason.group)?.words;

      return `With ${show.reason.kind} objects ${words ?? show.reason.group}: ${show.reason.restsOn.filter((part) => part !== "").join(" ")}`;
    }
    case "provider":
      return `Served by ${show.provider}`;
    default:
      return undefined;
  }
}

function sameShow(one: Show, other: Show): boolean {
  const empty = (show: Show) => show.show === "look" || show.show === "invalid";

  return (empty(one) && empty(other)) || JSON.stringify(one) === JSON.stringify(other);
}

// The buttons over the list, in their order: "Need a look", the words of the health, "Stale", "Changing", the button of
// a value that a card, a group or a provider set while it holds, and "Every Cluster" last; the one of the value shown
// pressed. A press of the pressed button of its own, or of "Need a look", gives the list its first value back. The
// groups of "Why" give the button of a value of `reason:` their words. The counts wait, as the list does, until the
// first pass of the evaluation of the Machines has ended (`countOf`).
export function filterButtons(
  show: Show,
  clusters: readonly FilterCluster[],
  firstPassEnded: boolean,
  reasons?: Reasons,
): FilterButton[] {
  const button = (value: Show, words: string): FilterButton => ({
    show: value,
    words,
    count: countOf(value, clusters, firstPassEnded),
    pressed: sameShow(value, show),
  });
  const own = ownWords(show, reasons);

  return [
    button({ show: "look" }, "Need a look"),
    ...SHOW_HEALTHS.map((health) => button({ show: "health", health }, health)),
    button({ show: "stale" }, "Stale"),
    button({ show: "changing" }, "Changing"),
    ...(own === undefined ? [] : [button(show, own)]),
    button({ show: "all" }, "Every Cluster"),
  ];
}

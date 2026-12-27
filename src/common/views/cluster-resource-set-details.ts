/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the details of a ClusterResourceSet show (SPEC-0014, "The details of a ClusterResourceSet", P5 to P8), as data,
// one content in the drawer of its page, in the panel in the details of the host and in the tree of a Cluster. Which
// Clusters a set reaches, and what a binding records, come from its row (`clusterResourceSetRowOf`), and the states of
// the resources from the status model; none is computed again here.

import { firstNames } from "./class-clusters";
import { conditionViews, parsedTimeOf } from "./cluster-details";
import { isComplete, lastFailureOf, resourcesOf, strategyCell } from "./cluster-resource-set-cells";
import { CLUSTER_RESOURCE_SET_BINDINGS, CLUSTERS, notReadWords } from "./joined-kinds";
import { selectorSelects, selectorText } from "./label-selector";
import { clusterResourceSetStatusSection } from "./node-details";
import { fieldsOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { ADD_ON_DETAIL_WORDS, ADD_ON_WORDS } from "./words";

import type { ClusterObject, DeprecatedReason, KubeObjectData, RecordedResource, RecordedState } from "../status/index";
import type { AddOnCluster } from "./add-on-reach";
import type { Time } from "./cluster-cells";
import type { ConditionView } from "./cluster-details";
import type { AddOnRead, ClusterResourceSetRow } from "./context";
import type { JoinedKind } from "./joined-kinds";
import type { NodeStatusSection } from "./node-details";

// A text with the lines of its tooltip.
export interface AddOnText {
  readonly text: string;
  readonly tooltip: readonly string[];
}

// Selection ("The details", 3; P7): the selector as text, and the word of the strategy, or N/A with why, with the
// sentence of what it means, undefined for N/A.
export interface SetSelection {
  readonly selector: string;
  readonly strategy: AddOnText & { readonly sentence: string | undefined };
}

// The line of a resource under the row of a Cluster (P5): its words, and the instant whose age follows them, undefined
// for a state with none.
export interface ClusterResourceLine extends AddOnText {
  readonly kind: string;
  readonly name: string;
  readonly since: Time | undefined;
}

// A row of the table of the Clusters (P5).
export interface SetClusterRow {
  readonly name: string;
  // Whether the name is a link: the Cluster was read. A name that is text says why in `why`.
  readonly read: boolean;
  readonly why: readonly string[];
  readonly reached: AddOnText;
  // What follows from the word of Reached, under it.
  readonly reachedRemark: string | undefined;
  // `<applied> of <resources>`, "Nothing recorded" or "not read", and why under it, for the last two.
  readonly applied: AddOnText;
  readonly appliedWhy: string | undefined;
  readonly lastTry: Time | undefined;
  readonly resources: readonly ClusterResourceLine[];
}

export interface SetClusters {
  // One of the two kinds still loads: the spinner stands in the place of the table.
  readonly pending: boolean;
  // Those not complete, those not reached and, unless they are folded, the complete ones, in the order of P5.
  readonly rows: readonly SetClusterRow[];
  // The complete ones where they are more than five, under the button of `ADD_ON_DETAIL_WORDS.completeFolded`.
  readonly folded: readonly SetClusterRow[];
  // In the place of the table with no row.
  readonly none: string | undefined;
  // The line of the Clusters of the namespace that the set does not select; undefined with none, with the Clusters not
  // read and in the tree.
  readonly notSelected: string | undefined;
  // The kinds that were not read, each with why and the permission that the read takes.
  readonly unread: readonly { readonly noun: string; readonly lines: readonly string[] }[];
}

// A resource of `spec.resources` (P8), text, with how many of the Clusters reached now have it applied; undefined with a
// kind not read, with no Cluster reached and in the tree.
export interface SetResource {
  readonly kind: string;
  readonly name: string;
  readonly appliedTo: string | undefined;
}

export interface ClusterResourceSetDetails {
  readonly status: NodeStatusSection;
  readonly selection: SetSelection;
  readonly clusters: SetClusters;
  readonly resources: readonly SetResource[];
  readonly conditions: readonly ConditionView[] | undefined;
  // In the tree, whose table has the row of its Cluster alone.
  readonly inTree: boolean;
}

// The complete Clusters that stand in the table by themselves; more are folded (P5).
const COMPLETE_SHOWN = 5;

// The last failures that come before the entry of a Cluster, and so may say why one has none; the others come after it,
// and so are of another Cluster (P5; facts 3, 4).
const BEFORE_THE_ENTRY: readonly DeprecatedReason[] = [
  "ClusterMatchFailed",
  "RetrievingResourceFailed",
  "WrongSecretType",
];

const plain = (text: string): AddOnText => ({ text, tooltip: [] });

function isDeleting(object: KubeObjectData): boolean {
  return textOf(metadataOf(object)?.deletionTimestamp) !== undefined;
}

// Selection ("The details", 3; P7)

function selectionOf(row: ClusterResourceSetRow): SetSelection {
  const words = ADD_ON_DETAIL_WORDS;
  const selector = selectorText(fieldsOf(row.set.spec)?.clusterSelector, words.selectsNone);
  const { text, tooltip } = strategyCell(row);
  // The two words that the cell knows, each with its sentence; its N/A says why.
  const known = text === "ApplyOnce" || text === "Reconcile" ? text : undefined;

  return {
    selector: selector ?? words.selectorNotValid,
    strategy: {
      text,
      tooltip:
        known === undefined
          ? tooltip === undefined
            ? []
            : [tooltip]
          : [...(known === "ApplyOnce" ? [words.countsAsApplied] : []), words.strategyFixed],
      sentence: known === undefined ? undefined : words.strategies[known],
    },
  };
}

// Clusters (P5)

const LINE_WORDS: Readonly<Record<RecordedState, { text: string; noTime: string; tooltip: readonly string[] }>> = {
  applied: {
    text: ADD_ON_DETAIL_WORDS.resourceApplied,
    noTime: ADD_ON_DETAIL_WORDS.resourceApplied,
    tooltip: [],
  },
  "not applied": {
    text: ADD_ON_DETAIL_WORDS.resourceNotApplied,
    noTime: ADD_ON_DETAIL_WORDS.resourceNotAppliedNoTime,
    tooltip: [ADD_ON_DETAIL_WORDS.applyFailed],
  },
  "content not read": {
    text: ADD_ON_DETAIL_WORDS.resourceNotApplied,
    noTime: ADD_ON_DETAIL_WORDS.resourceNotAppliedNoTime,
    tooltip: [ADD_ON_DETAIL_WORDS.contentNotRead],
  },
  missing: {
    text: ADD_ON_DETAIL_WORDS.resourceMissing,
    noTime: ADD_ON_DETAIL_WORDS.resourceMissing,
    tooltip: [ADD_ON_DETAIL_WORDS.missingWhy],
  },
  "no longer named": {
    text: ADD_ON_DETAIL_WORDS.resourceNoLongerNamed,
    noTime: ADD_ON_DETAIL_WORDS.resourceNoLongerNamed,
    tooltip: [ADD_ON_DETAIL_WORDS.nothingRemoves],
  },
};

// The line of a resource. A resource that no entry names has no time, and the time of one that the set no longer names
// is that of an older apply, which its words do not say. Why the set applies nothing to the Cluster, where the view
// knows it, is the tooltip of a missing one, in the place of the reasons of the project (SPEC-0014, "Notes and
// deviations").
function lineOf({ kind, name, state, time }: RecordedResource, why: string | undefined): ClusterResourceLine {
  const words = LINE_WORDS[state];
  const since = state === "missing" || state === "no longer named" ? undefined : parsedTimeOf(time);

  return {
    kind,
    name,
    text: since === undefined ? words.noTime : words.text,
    tooltip: state === "missing" && why !== undefined ? [why] : words.tooltip,
    since,
  };
}

// The latest time of the entry, those of the resources that the set no longer names included; a time that is not valid
// says no instant.
function lastTryOf(resources: readonly RecordedResource[]): Time | undefined {
  const [latest] = resources
    .flatMap(({ time }) => (time.state === "accepted" ? [time] : []))
    .sort((one, other) => other.instant - one.instant);

  return parsedTimeOf(latest);
}

function reachedOf(
  { object, reached }: AddOnCluster,
  clustersRead: ClusterResourceSetRow["clustersRead"],
): Pick<SetClusterRow, "reached" | "reachedRemark"> {
  const words = ADD_ON_DETAIL_WORDS;
  const said = (text: string, reachedRemark?: string) => ({ reached: plain(text), reachedRemark });

  if (clustersRead !== "given") return said(words.reachNotKnown);
  if (object === undefined) return said(words.clusterNotFound);
  if (isDeleting(object)) return said(words.beingDeleted);
  return reached === true ? said(words.selected) : said(words.noLongerSelected, words.bindingKeeps);
}

// Why the set records nothing more for a Cluster that it reaches, by the first that holds (P5); undefined when nothing
// that was read says it.
function whyNothing({ set, status }: ClusterResourceSetRow): string | undefined {
  const { activities } = status;
  const failure = lastFailureOf(status);

  if (isDeleting(set)) return ADD_ON_DETAIL_WORDS.whyDeleting;
  // The pause as the status model reads it (SPEC-0003, P19).
  if (activities.state === "read" && activities.activities.some(({ name }) => name === "Paused")) {
    return ADD_ON_DETAIL_WORDS.whyPaused;
  }
  return failure !== undefined && BEFORE_THE_ENTRY.includes(failure.reason) ? failure.words : undefined;
}

function appliedOf(
  row: ClusterResourceSetRow,
  { recorded, unreadable }: AddOnCluster,
): Pick<SetClusterRow, "applied" | "appliedWhy"> {
  const words = ADD_ON_DETAIL_WORDS;
  const { bindingsRead } = row;

  if (bindingsRead !== "given") {
    return {
      applied: {
        text: words.notRead,
        tooltip:
          bindingsRead === "pending"
            ? []
            : notReadWords(CLUSTER_RESOURCE_SET_BINDINGS, bindingsRead, namespaceOf(row.set) ?? ""),
      },
      appliedWhy: undefined,
    };
  }
  if (unreadable) return { applied: plain("N/A"), appliedWhy: words.entryNotReadable };
  if (recorded === undefined)
    return { applied: plain(words.nothingRecorded), appliedWhy: whyNothing(row) ?? words.whyUnknown };

  // Of the resources that the set names now: one that it no longer names is a line, and no part of the count.
  const named = recorded.resources.filter(({ state }) => state !== "no longer named");

  return {
    applied: plain(words.applied(named.filter(({ state }) => state === "applied").length, named.length)),
    appliedWhy: undefined,
  };
}

function clusterRowOf(row: ClusterResourceSetRow, cluster: AddOnCluster): SetClusterRow {
  const { clustersRead, set } = row;
  const { name, object, reached, recorded } = cluster;
  const resources = recorded?.resources ?? [];
  const why = reached === false ? ADD_ON_DETAIL_WORDS.missingNotReached : whyNothing(row);

  return {
    name,
    read: object !== undefined,
    why:
      object !== undefined || clustersRead === "pending"
        ? []
        : clustersRead === "given"
          ? [ADD_ON_DETAIL_WORDS.clusterNotFound]
          : notReadWords(CLUSTERS, clustersRead, namespaceOf(set) ?? ""),
    ...reachedOf(cluster, clustersRead),
    ...appliedOf(row, cluster),
    lastTry: lastTryOf(resources),
    resources: resources.map((resource) => lineOf(resource, why)),
  };
}

// The Clusters of the namespace that the set does not select, those of the table left out, and one that is deleting and
// that its selector selects, of which "not selected" would not be true.
function notSelectedOf(row: ClusterResourceSetRow, clusters: readonly ClusterObject[]): string | undefined {
  const shown = new Set(row.clusters.map(({ name }) => name));
  const names = clusters
    .filter((cluster) => !selectorSelects(fieldsOf(row.set.spec)?.clusterSelector, metadataOf(cluster)?.labels))
    .flatMap((cluster) => nameOf(cluster) ?? [])
    .filter((name) => !shown.has(name))
    .sort((one, other) => one.localeCompare(other));

  return names.length === 0 ? undefined : ADD_ON_DETAIL_WORDS.notSelected(firstNames(names));
}

function clustersSectionOf(
  row: ClusterResourceSetRow,
  { clustersOfNamespace, inTree }: ClusterResourceSetDetailsInput,
): SetClusters {
  const { clustersRead, bindingsRead } = row;
  const namespace = namespaceOf(row.set) ?? "";
  const pending = clustersRead === "pending" || bindingsRead === "pending";
  const why = (joined: JoinedKind, read: AddOnRead) =>
    read === "given" || read === "pending" ? [] : [{ noun: joined.noun, lines: notReadWords(joined, read, namespace) }];
  const unread = [...why(CLUSTERS, clustersRead), ...why(CLUSTER_RESOURCE_SET_BINDINGS, bindingsRead)];

  if (pending) return { pending, rows: [], folded: [], none: undefined, notSelected: undefined, unread };

  // The row gives them by name: those reached and not complete, those not reached or not known, and the complete ones.
  const complete = row.clusters.filter((cluster) => cluster.reached === true && isComplete(cluster));
  const rowsOf = (clusters: readonly AddOnCluster[]) => clusters.map((cluster) => clusterRowOf(row, cluster));
  const folds = complete.length > COMPLETE_SHOWN;

  return {
    pending,
    rows: rowsOf([
      ...row.clusters.filter((cluster) => cluster.reached === true && !isComplete(cluster)),
      ...row.clusters.filter((cluster) => cluster.reached !== true),
      ...(folds ? [] : complete),
    ]),
    folded: folds ? rowsOf(complete) : [],
    none: row.clusters.length === 0 && unread.length === 0 ? ADD_ON_WORDS.reachesNone : undefined,
    notSelected: inTree || clustersRead !== "given" ? undefined : notSelectedOf(row, clustersOfNamespace),
    unread,
  };
}

// Resources ("The details", 5; P8)

function resourcesSectionOf(row: ClusterResourceSetRow, inTree: boolean): readonly SetResource[] {
  const read = row.clustersRead === "given" && row.bindingsRead === "given";
  const reached = row.clusters.filter((cluster) => cluster.reached === true);

  return resourcesOf(row).map(({ kind, name }) => {
    const applied = reached.filter(({ recorded }) =>
      recorded?.resources.some(
        (resource) => resource.kind === kind && resource.name === name && resource.state === "applied",
      ),
    );

    return {
      kind,
      name,
      appliedTo:
        inTree || !read || reached.length === 0
          ? undefined
          : ADD_ON_DETAIL_WORDS.appliedTo(applied.length, reached.length),
    };
  });
}

export interface ClusterResourceSetDetailsInput {
  // The Clusters read in the namespace of the set, for the line of those not selected; none in the tree.
  readonly clustersOfNamespace: readonly ClusterObject[];
  // At the node of the tree, which leaves out what counts the Clusters outside it.
  readonly inTree: boolean;
}

// The details of a set from its row.
export function clusterResourceSetDetailsOf(
  row: ClusterResourceSetRow,
  input: ClusterResourceSetDetailsInput,
): ClusterResourceSetDetails {
  return {
    status: clusterResourceSetStatusSection(row),
    selection: selectionOf(row),
    clusters: clustersSectionOf(row, input),
    resources: resourcesSectionOf(row, input.inTree),
    conditions: conditionViews(row.conditions),
    inTree: input.inTree,
  };
}

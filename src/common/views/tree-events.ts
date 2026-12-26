/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The column Events of the tree of a Cluster (SPEC-0017, P9, P10, P12), as pure functions of the tree and of the
// warnings that its read gives by the `uid` of their object: what each row says of the object of its node and of the
// objects under it. A warning is found by the `uid` of a node alone, so an event about an object that is no node of the
// tree is never drawn and never counted (P9), and it gives no health, no activity, no order and no expansion (P13).

import { metadataOf, textOf } from "./objects";

import type { ClusterTree, ObjectNode, TreeNode } from "./cluster-tree";
import type { ObjectWarning } from "./events";

// What the tree knows of the events of its namespace (P12): nothing yet; nothing, with the message of each answer,
// after a list that was refused or failed, at first or later; or the warnings of each object, by its `uid`, each reason
// once, the newest first, also while they are not followed.
export type EventsRead =
  | { readonly state: "pending" }
  | { readonly state: "held"; readonly messages: readonly string[] }
  | { readonly state: "read"; readonly byUid: ReadonlyMap<string, readonly ObjectWarning[]> };

// How many objects under a node, at any depth, have a Warning, and the newest Warning of them all, with its object.
export interface EventsBelow {
  readonly count: number;
  readonly newest: ObjectWarning;
  readonly node: ObjectNode;
}

// What a row says of the object of its node: the spinner of the host; its warnings, each reason once, the newest first;
// or words, with why in the tooltip, a line for each text.
export type OwnEvents =
  | { readonly form: "pending" }
  | { readonly form: "warning"; readonly warnings: readonly ObjectWarning[] }
  | { readonly form: "words"; readonly text: string; readonly tooltip: readonly string[] };

// The cell Events of a row: what it says of its own object, undefined on a virtual node with a count, which takes the
// place of its N/A; then the count of the objects under it, when one of them has a Warning.
export interface EventsCell {
  readonly own: OwnEvents | undefined;
  readonly below: EventsBelow | undefined;
}

// The words of the column (P10, P12), which DESIGN.md records.
export const TREE_EVENT_WORDS = {
  // The one word of the column that the search of the tree matches.
  warning: "Warning",
  none: "None",
  noneWhy: "No Warning is kept about it. This does not say that it is healthy.",
  notRead: "Not read",
  notApplicable: "N/A",
  unreadObject: "The object was not read, so its events cannot be told.",
  elsewhere: "The tree reads the events of the namespace of the Cluster alone.",
  noObject: "It is no object, so no event is about it.",
  below: (count: number) => `${count} below`,
  // The line of the tooltip of a count, which goes on with the age of the event when it has one.
  newestBelow: (count: number, reason: string, object: string) => `${count} below, the newest: ${reason}, on ${object}`,
} as const;

// The namespace of an object, `default` for one with none, in which the events of such an object are (E12).
function namespaceOfEvents(node: ObjectNode): string {
  return node.namespace || "default";
}

// Whether an object is in the namespace of the Cluster, the one whose events the tree reads (P8): the ClusterClass may
// be in another.
function isInNamespace(tree: ClusterTree, node: ObjectNode): boolean {
  return namespaceOfEvents(node) === namespaceOfEvents(tree.root);
}

// The warnings of the object of a node, none for a node that is no object read in the namespace of the Cluster, and
// none until the events are read.
function warningsOf(tree: ClusterTree, node: TreeNode, events: EventsRead): readonly ObjectWarning[] {
  if (events.state !== "read" || node.form !== "object" || !isInNamespace(tree, node)) return [];

  const uid = textOf(metadataOf(node.object)?.uid);

  return (uid === undefined ? undefined : events.byUid.get(uid)) ?? [];
}

// The objects of two groups together: the newest of the first stays unless that of the other is newer, so that the
// order of the tree breaks a tie, and a Warning with no time gives way to any that has one.
function together(one: EventsBelow | undefined, other: EventsBelow | undefined): EventsBelow | undefined {
  if (one === undefined || other === undefined) return one ?? other;

  const newer = (other.newest.instant ?? Number.NEGATIVE_INFINITY) > (one.newest.instant ?? Number.NEGATIVE_INFINITY);

  return { ...(newer ? other : one), count: one.count + other.count };
}

// The objects under each node that have a Warning, by the identity of the node, none for a node with none under it and
// none at all until the events are read (P10). Each object is one node of the tree, and so counts once, whatever the
// number of its reasons.
export function eventsBelowOf(tree: ClusterTree, events: EventsRead): ReadonlyMap<string, EventsBelow> {
  const below = new Map<string, EventsBelow>();
  const visit = (node: TreeNode): EventsBelow | undefined => {
    let under: EventsBelow | undefined;

    for (const child of node.children) {
      const [newest] = warningsOf(tree, child, events);

      if (child.form === "object" && newest !== undefined) under = together(under, { count: 1, newest, node: child });
      under = together(under, visit(child));
    }
    if (under !== undefined) below.set(node.id, under);
    return under;
  };

  if (events.state === "read") visit(tree.root);
  return below;
}

// Whether the object of a node has a Warning that its row says, for the search of the tree (P10).
export function hasWarning(tree: ClusterTree, node: TreeNode, events: EventsRead): boolean {
  return warningsOf(tree, node, events).length > 0;
}

function words(text: string, ...tooltip: string[]): OwnEvents {
  return { form: "words", text, tooltip };
}

// The words of an object whose events are not told: its tooltip starts with the word of the cell, which a narrow window
// cuts before a count of the objects below, so that what is cut is whole there (P10).
function untold(word: string, ...why: string[]): OwnEvents {
  return words(word, word, ...why);
}

function ownEventsOf(tree: ClusterTree, node: TreeNode, events: EventsRead, unreadWord: string | undefined): OwnEvents {
  switch (node.form) {
    // What no read of the events can change comes first: a row that is no object, one whose object was not read, and
    // one whose object is in a namespace that the tree does not read.
    case "virtual":
    case "entry":
      return words(TREE_EVENT_WORDS.notApplicable, TREE_EVENT_WORDS.noObject);
    case "kind":
      return untold(unreadWord ?? TREE_EVENT_WORDS.notRead, TREE_EVENT_WORDS.unreadObject);
    case "reference":
      return node.read.state === "pending"
        ? { form: "pending" }
        : untold(unreadWord ?? TREE_EVENT_WORDS.notRead, TREE_EVENT_WORDS.unreadObject);
    case "object": {
      if (!isInNamespace(tree, node)) return words(TREE_EVENT_WORDS.notApplicable, TREE_EVENT_WORDS.elsewhere);
      if (events.state === "pending") return { form: "pending" };
      if (events.state === "held") return untold(TREE_EVENT_WORDS.notRead, ...events.messages);

      const warnings = warningsOf(tree, node, events);

      return warnings.length > 0
        ? { form: "warning", warnings }
        : words(TREE_EVENT_WORDS.none, TREE_EVENT_WORDS.noneWhy);
    }
  }
}

// The cell Events of a node (P10, P12). `unreadWord` is the word of the cell Condition of a node that is not read or
// not found (SPEC-0005, P12).
export function eventsCellOf(
  tree: ClusterTree,
  node: TreeNode,
  events: EventsRead,
  below: EventsBelow | undefined,
  unreadWord: string | undefined,
): EventsCell {
  return {
    own: node.form === "virtual" && below !== undefined ? undefined : ownEventsOf(tree, node, events, unreadWord),
    below,
  };
}
